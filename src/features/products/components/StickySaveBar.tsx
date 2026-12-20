import { Button } from "@/components/ui/button";
import { en } from "@/content/en";
import { touch } from "@/components/shared/form-fields";

type Props = {
  /** Shown when the form has changes, or always on a new product. */
  visible: boolean;
  saving: boolean;
  submitLabel: string;
  onDiscard?: () => void;
};

/** Sticks to the bottom of the screen so Save is always in reach. */
export function StickySaveBar({ visible, saving, submitLabel, onDiscard }: Props) {
  if (!visible) return null;
  return (
    <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-between gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-lg sm:border lg:col-span-3">
      <p className="text-sm text-muted-foreground">{onDiscard ? en.productForm.unsaved : ""}</p>
      <div className="flex gap-2">
        {onDiscard && (
          <Button type="button" variant="outline" className={touch} onClick={onDiscard} disabled={saving}>
            {en.productForm.discard}
          </Button>
        )}
        <Button type="submit" className={touch} disabled={saving}>
          {saving ? en.common.saving : submitLabel}
        </Button>
      </div>
    </div>
  );
}
