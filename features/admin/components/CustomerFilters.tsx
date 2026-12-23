"use client";

import { Search } from "lucide-react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useListFilters } from "@/features/admin/hooks/useListFilters";
import {
  ROLE_COPY,
  USER_ROLES,
  type UserRole,
} from "@/features/admin/lib/roles";

/**
 * Search and role filtering live in the URL, so the customers page stays a
 * Server Component and Mongo does the work — the same arrangement as
 * OrderFilters. Every change resets to page 1, or you can land on page 4 of a
 * two-page result.
 */
export default function CustomerFilters({
  counts,
}: {
  counts: Record<UserRole | "all", number>;
}) {
  const { search, changeSearch, submitSearch, filter, setFilter, isPending } =
    useListFilters("role");

  return (
    <div
      className="flex flex-col gap-4 sm:flex-row sm:items-center"
      data-pending={isPending || undefined}
    >
      <form role="search" className="flex-1" onSubmit={submitSearch}>
        <Field className="border-primary border-b p-2" orientation="horizontal">
          <Input
            className="focus-visible:border-input focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
            value={search}
            placeholder="Enter to search name, email or phone…"
            aria-label="Search customers"
            onChange={(event) => changeSearch(event.target.value)}
          />
          <button type="submit" aria-label="Search" className="cursor-pointer">
            <Search />
          </button>
        </Field>
      </form>

      <Field className="border-primary w-48 border-b p-2">
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger aria-label="Filter by role">
            <SelectValue placeholder="Role" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">
                All Roles
                {counts.all > 0 && (
                  <span className="text-muted-foreground">({counts.all})</span>
                )}
              </SelectItem>
              {USER_ROLES.map((role) => (
                <SelectItem key={role} value={role}>
                  {/* Pluralised: the option names a group, not one person's
                      role. */}
                  {ROLE_COPY[role]}s
                  {counts[role] > 0 && (
                    <span className="text-muted-foreground">
                      ({counts[role]})
                    </span>
                  )}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </div>
  );
}
