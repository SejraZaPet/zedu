import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, School } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { filterSchoolOptions, type SchoolOption } from "@/lib/user-school";
import { cn } from "@/lib/utils";

interface SchoolComboboxProps {
  schools: SchoolOption[];
  value: string | null;
  onValueChange: (schoolId: string | null, school: SchoolOption | null) => void;
  disabled?: boolean;
  loading?: boolean;
  allowNoSchool?: boolean;
  triggerLabel?: string;
  ariaLabel?: string;
}

/** Jediný výběr školy pro ruční správu uživatelů. Neprovádí zápis sám. */
const SchoolCombobox = ({
  schools,
  value,
  onValueChange,
  disabled = false,
  loading = false,
  allowNoSchool = true,
  triggerLabel,
  ariaLabel = "Výběr školy",
}: SchoolComboboxProps) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selectedSchool = schools.find((school) => school.id === value) ?? null;
  const filteredSchools = useMemo(() => filterSchoolOptions(schools, query), [schools, query]);

  const selectSchool = (school: SchoolOption | null) => {
    onValueChange(school?.id ?? null, school);
    setOpen(false);
    setQuery("");
  };

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          disabled={disabled || loading}
          className="w-full min-w-0 justify-between gap-2"
        >
          <span className="flex min-w-0 items-center gap-2">
            <School className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">
              {loading ? "Načítání škol…" : selectedSchool?.name ?? triggerLabel ?? "Vyberte školu"}
            </span>
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(22rem,calc(100vw-2rem))] p-0" align="start">
        <Command shouldFilter={false} label="Hledat školu">
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Hledat školu podle názvu…"
            aria-label="Hledat školu"
          />
          <CommandList>
            <CommandEmpty>Škola nenalezena.</CommandEmpty>
            <CommandGroup>
              {allowNoSchool && (
                <CommandItem value="bez-skoly" onSelect={() => selectSchool(null)}>
                  <Check className={cn("mr-2 h-4 w-4", value === null ? "opacity-100" : "opacity-0")} />
                  Bez školy
                </CommandItem>
              )}
              {filteredSchools.map((school) => (
                <CommandItem key={school.id} value={school.id} onSelect={() => selectSchool(school)}>
                  <Check className={cn("mr-2 h-4 w-4", value === school.id ? "opacity-100" : "opacity-0")} />
                  <span className="min-w-0 break-words">{school.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

export default SchoolCombobox;
