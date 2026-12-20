"use client";

import * as React from "react";

/** A GET form that submits when a select or checkbox changes. Without script, the search button still submits it. */
export function AutoSubmitForm(props: React.FormHTMLAttributes<HTMLFormElement>) {
  return (
    <form
      {...props}
      onChange={(e) => {
        const t = e.target as HTMLElement;
        if (t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && t.type === "checkbox")) e.currentTarget.requestSubmit();
      }}
    />
  );
}
