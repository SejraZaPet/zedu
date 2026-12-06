import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
const mocks = vi.hoisted(() => ({ invoke: vi.fn(), order: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ order: mocks.order }) }) }), functions: { invoke: mocks.invoke } } }));
import PracticeAttachments from '@/components/practice/PracticeAttachments';
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('soukromé přílohy dne', () => {
  it('bez ověřené služby žádný upload ani požadavek', () => {
    render(<PracticeAttachments entryId="entry" editable available={false} />);
    expect(screen.queryByRole('button')).toBeNull(); expect(mocks.order).not.toHaveBeenCalled();
  });
  it('zamčený týden nemá nahrávání', async () => {
    mocks.order.mockResolvedValue({ data: [], error: null });
    const { container } = render(<PracticeAttachments entryId="entry" available editable={false} />);
    await waitFor(() => expect(mocks.order).toHaveBeenCalled());
    expect(container.querySelector('input[type=file]')).toBeNull();
  });
  it('dvě fotografie se nahrají po sobě a seznam se obnoví až po dávce', async () => {
    mocks.order.mockResolvedValue({ data: [], error: null }); mocks.invoke.mockResolvedValue({ data: { id: 'new' }, error: null });
    const { container } = render(<PracticeAttachments entryId="entry" available editable />);
    await waitFor(() => expect(mocks.order).toHaveBeenCalledTimes(1));
    const input = container.querySelector('input[type=file]'); if (!input) throw new Error('Missing input');
    fireEvent.change(input, { target: { files: [new File(['one'], 'a.jpg', { type: 'image/jpeg' }), new File(['two'], 'b.png', { type: 'image/png' })] } });
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mocks.order).toHaveBeenCalledTimes(2));
    expect(mocks.invoke.mock.calls.map(call => call[1].body.get('file').name)).toEqual(['a.jpg', 'b.png']);
  });
  it('čtyři fotky se odmítne před prvním uploadem', async () => {
    mocks.order.mockResolvedValue({ data: [], error: null });
    const { container } = render(<PracticeAttachments entryId="entry" available editable />);
    await waitFor(() => expect(mocks.order).toHaveBeenCalled());
    const input = container.querySelector('input[type=file]'); if (!input) throw new Error('Missing input');
    fireEvent.change(input, { target: { files: Array.from({ length: 7 }, () => new File(['a'], 'a.jpg', { type: 'image/jpeg' })) } });
    await screen.findByRole('alert'); expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it('vlastník v draftu odebere fotku po potvrzení a počet se aktualizuje', async () => {
    const counts: (number | null)[] = [];
    mocks.order.mockResolvedValueOnce({ data: [{ id: 'a1', mime_type: 'image/jpeg' }], error: null }).mockResolvedValue({ data: [], error: null });
    mocks.invoke.mockResolvedValue({ data: { deleted: true, url: '' }, error: null });
    render(<PracticeAttachments entryId="entry" available deletable onCountChange={c => counts.push(c)} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Odebrat fotku 1' }));
    expect(mocks.invoke).not.toHaveBeenCalledWith('practice-diary-files', { body: { action: 'delete', attachmentId: 'a1' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Odebrat fotku' }));
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith('practice-diary-files', { body: { action: 'delete', attachmentId: 'a1' } }));
    await waitFor(() => expect(counts.at(-1)).toBe(0));
  });
  it('bez práva editace není tlačítko Odebrat fotku', async () => {
    mocks.order.mockResolvedValue({ data: [{ id: 'a1', mime_type: 'image/jpeg' }], error: null });
    render(<PracticeAttachments entryId="entry" available />);
    await screen.findByRole('button', { name: 'Zobrazit přílohu 1' });
    expect(screen.queryByRole('button', { name: /Odebrat/ })).toBeNull();
  });
});