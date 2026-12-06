import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ rpc: vi.fn(), range: vi.fn(), replies: [] as unknown[] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mock.rpc } }));
import { loadPracticeReviewQueue } from "./practice-data";
import { filterPracticeQueue, practiceCheckCandidates, practiceQueueState, validatePracticeCheckSelection } from "./practice-review-queue";
beforeEach(() => { vi.clearAllMocks(); mock.replies = []; mock.rpc.mockReturnValue({ range: mock.range }); mock.range.mockImplementation(() => Promise.resolve(mock.replies.shift())); });
it("počítadlo i fronta obsahují pouze oprávněné třídy, ne cizí týdny", async () => {
  mock.replies = [{ error: null, data: [{ week_id: "1", class_id: "A", reviewed: false }, { week_id: "2", class_id: "A", reviewed: true }, { week_id: "3", class_id: "B", reviewed: false }] }];
  const rows = await loadPracticeReviewQueue(["A"]);
  expect(rows.map(row => row.week_id)).toEqual(["1", "2"]); expect(rows.filter(row => !row.reviewed).length).toBe(1);
});
it("třídní bez managed tříd nečte hodnocení ani počítadlo", async () => { expect(await loadPracticeReviewQueue([])).toEqual([]); expect(mock.rpc).not.toHaveBeenCalled(); });
it("načte všechny stránky, ne pouze prvních 500 týdnů", async () => {
  mock.replies = [{ error: null, data: Array.from({ length: 500 }, (_, i) => ({ class_id: "A", week_id: String(i) })) }, { error: null, data: [{ class_id: "A", week_id: "500" }] }];
  expect(await loadPracticeReviewQueue(["A"])).toHaveLength(501); expect(mock.range).toHaveBeenNthCalledWith(2, 500, 999);
});
it("chybu fronty neinterpretuje jako žádné čekající týdny", async () => { mock.replies = [{ error: { code: "42501" }, data: null }]; await expect(loadPracticeReviewQueue(["A"])).rejects.toThrow(); });
describe("stav řádku kontroly",()=>{
 const rated={reviewed:true,checked:false,returned:false};
 it("rozlišuje čekající, hodnocené, zkontrolované a vrácené",()=>{expect(practiceQueueState({reviewed:false})).toBe("waiting");expect(practiceQueueState(rated)).toBe("rated");expect(practiceQueueState({...rated,checked:true})).toBe("checked");expect(practiceQueueState({...rated,returned:true})).toBe("returned");});
 it("čtyři filtry nepovažují N za chybějící hodnocení",()=>{const n={...rated,grade:null,not_graded:true};expect(filterPracticeQueue([n,{...rated,week_id:'checked',checked:true},{reviewed:false}], "pending")).toHaveLength(1);expect(filterPracticeQueue([n], "reviewed")).toEqual([n]);expect(filterPracticeQueue([n], "checked")).toEqual([]);expect(filterPracticeQueue([n], "all")).toEqual([n]);});
 it("filtr Vráceno ukáže jen vrácené týdny",()=>{const r={...rated,returned:true};expect(filterPracticeQueue([rated,r],"returned")).toEqual([r]);expect(filterPracticeQueue([rated,r],"reviewed")).toEqual([rated]);});
 it("hromadně vybere jen hodnocené dosud nezkontrolované týdny včetně N",()=>{const n={...rated,grade:null,not_graded:true};expect(practiceCheckCandidates([n,{...rated,checked:true},{reviewed:false},{...rated,returned:true}])).toEqual([n]);});
 it("limit 200 a duplicity se kontrolují před zápisem",()=>{expect(()=>validatePracticeCheckSelection(Array(200).fill('x').map((_,i)=>String(i)))).not.toThrow();expect(()=>validatePracticeCheckSelection(Array(201).fill('x').map((_,i)=>String(i)))).toThrow('200');expect(()=>validatePracticeCheckSelection(['x','x'])).toThrow('duplicit');expect(()=>validatePracticeCheckSelection([])).toThrow();});
});
