"use client";

import * as React from "react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { en } from "@/content/en";
import type { Item } from "../schemas";
import { AdjustDialog } from "./AdjustDialog";
import { DeleteDialog } from "./DeleteDialog";
import { ItemFormDialog } from "./ItemFormDialog";
import { ProduceDialog } from "./ProduceDialog";
import { touch } from "@/components/shared/form-fields";

type Kind = "adjust" | "produce" | "edit" | "delete";

type Props = {
  item: Item;
  /** `menu` is a row menu. `buttons` is the drawer header. */
  layout: "menu" | "buttons";
  onResult: (message: string) => void;
  onOpenDrawer: (id: string) => void;
  /** Called after a delete, so the drawer can close. */
  onRemoved?: () => void;
};

/** One place for the row menu or drawer buttons and the dialogs they open. */
export function ItemActions({ item, layout, onResult, onOpenDrawer, onRemoved }: Props) {
  const [dialog, setDialog] = React.useState<Kind | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const returnTo = React.useRef<HTMLElement | null>(null);
  const t = en.items.menu;

  function open(kind: Kind) {
    returnTo.current = layout === "menu" ? triggerRef.current : (document.activeElement as HTMLElement | null);
    setDialog(kind);
  }

  const dialogProps = {
    item,
    open: true,
    onOpenChange: (o: boolean) => !o && setDialog(null),
    onCloseAutoFocus: (e: Event) => {
      e.preventDefault();
      returnTo.current?.focus();
    },
  };
  const finished = item.kind === "finished";
  const noRecipe = item.recipe_cost_warning;

  return (
    <>
      {layout === "menu" ? (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button ref={triggerRef} variant="ghost" size="icon" className="h-11 w-11 md:h-9 md:w-9" aria-label={en.items.actionsFor(item.name)}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => open("adjust")}>{t.adjust}</DropdownMenuItem>
            {finished && <DropdownMenuItem onSelect={() => open("produce")}>{t.produce}</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => onOpenDrawer(item.id)}>{t.history}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => open("edit")}>{t.edit}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => open("delete")} className="text-destructive focus:text-destructive">
              {t.delete}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className={touch} onClick={() => open("adjust")}>
            {t.adjust}
          </Button>
          {finished && (
            <Button
              variant="outline"
              size="sm"
              className={touch}
              disabled={noRecipe}
              title={noRecipe ? en.drawer.produceDisabled : undefined}
              onClick={() => open("produce")}
            >
              {t.produce}
            </Button>
          )}
          <Button variant="outline" size="sm" className={touch} onClick={() => open("edit")}>
            {t.edit}
          </Button>
          <Button variant="outline" size="sm" className={touch} onClick={() => open("delete")}>
            {t.delete}
          </Button>
        </div>
      )}

      {dialog === "adjust" && <AdjustDialog {...dialogProps} onDone={onResult} />}
      {dialog === "produce" && (
        <ProduceDialog {...dialogProps} onDone={onResult} onOpenRecipe={() => onOpenDrawer(item.id)} />
      )}
      {dialog === "edit" && <ItemFormDialog {...dialogProps} onDone={onResult} />}
      {dialog === "delete" && (
        <DeleteDialog
          {...dialogProps}
          onDone={(message, removed) => {
            onResult(message);
            if (removed) onRemoved?.();
          }}
        />
      )}
    </>
  );
}
