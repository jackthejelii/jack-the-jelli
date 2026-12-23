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

interface ProductFiltersProps {
  search: string;
  /** Raw URL values; "all" stands for no filter. */
  stock: string;
  status: string;
  onSearchChange: (value: string) => void;
  onFilterChange: (key: "stock" | "status", value: string) => void;
}

/** The inventory table's filter row. ProductTable owns the state behind it. */
export default function ProductFilters({
  search,
  stock,
  status,
  onSearchChange,
  onFilterChange,
}: ProductFiltersProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <Field
        className="border-primary flex-1 border-b p-2"
        orientation="horizontal"
      >
        <Input
          className="focus-visible:border-input focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
          value={search}
          placeholder="Search by name, SKU..."
          aria-label="Search products"
          onChange={(e) => onSearchChange(e.target.value)}
        />
        <Search />
      </Field>

      <Field className="border-primary w-48 border-b p-2">
        <Select
          value={stock}
          onValueChange={(value) => onFilterChange("stock", value)}
        >
          <SelectTrigger aria-label="Filter by stock status">
            <SelectValue placeholder="Stock Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">All Stock</SelectItem>
              <SelectItem value="in-stock">In Stock</SelectItem>
              <SelectItem value="low-stock">Low Stock</SelectItem>
              <SelectItem value="out-of-stock">Out of Stock</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <Field className="border-primary w-48 border-b p-2">
        <Select
          value={status}
          onValueChange={(value) => onFilterChange("status", value)}
        >
          <SelectTrigger aria-label="Filter by publish status">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="Published">Published</SelectItem>
              <SelectItem value="Draft">Draft</SelectItem>
              <SelectItem value="Archived">Archived</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </div>
  );
}
