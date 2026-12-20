"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { id } from "@/content/id";
import { useTheme, type Theme } from "./ThemeProvider";

const t = id.theme;
const ICON = { light: Sun, dark: Moon, system: Monitor } as const;

/** Menu with Light, Dark and System. The trigger shows the current choice and has a text name. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const Icon = ICON[theme];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={`${t.label}: ${t[theme]}`}>
          <Icon className="h-5 w-5" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)}>
          <DropdownMenuRadioItem value="light">{t.light}</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">{t.dark}</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">{t.system}</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
