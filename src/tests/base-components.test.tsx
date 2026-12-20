import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "@/components/ui/button";
import { Price, formatRupiah } from "@/components/shared/Price";
import { QuotaBar } from "@/components/shared/QuotaBar";
import { QuantityStepper } from "@/components/shared/QuantityStepper";
import { BannerPlaceholder, ImagePlaceholder } from "@/components/shared/ImagePlaceholder";
import { Tag } from "@/components/shared/Tag";
import { id } from "@/content/id";

describe("Button", () => {
  it("TC-CMP-01 sizes and pill", () => {
    render(
      <>
        <Button size="sm">a</Button>
        <Button size="md">b</Button>
        <Button size="lg">c</Button>
        <Button pill>d</Button>
      </>
    );
    expect(screen.getByText("a").className).toContain("h-9");
    expect(screen.getByText("b").className).toContain("h-11");
    expect(screen.getByText("c").className).toContain("h-[52px]");
    expect(screen.getByText("d").className).toContain("rounded-full");
  });

  it("TC-CMP-01 loading disables, sets aria-busy and keeps the label in the layout", () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Simpan
      </Button>
    );
    const b = screen.getByRole("button");
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute("aria-busy", "true");
    expect(within(b).getByText("Simpan").className).toContain("invisible");
    expect(b.querySelector("svg.animate-spin")).toBeTruthy();
    b.click();
    expect(onClick).not.toHaveBeenCalled();
  });

  it("keeps the asChild path unchanged", () => {
    render(
      <Button asChild pill>
        <a href="/x">Link</a>
      </Button>
    );
    const a = screen.getByRole("link", { name: "Link" });
    expect(a.className).toContain("rounded-full");
  });
});

describe("Price", () => {
  it("TC-CMP-02 formats without a space", () => {
    expect(formatRupiah(150000)).toBe("Rp150.000");
    expect(formatRupiah(0)).toBe("Rp0");
    expect(formatRupiah(1234567890)).toBe("Rp1.234.567.890");
    expect(formatRupiah(99.6)).toBe("Rp100");
  });

  it("TC-CMP-02 shows a sale price with the old price struck through and screen reader text", () => {
    const { container } = render(<Price price={150000} salePrice={100000} />);
    expect(screen.getByText("Rp100.000").className).toContain("text-accent");
    expect(screen.getByText("Rp150.000").tagName).toBe("S");
    expect(screen.getByText(id.ui.priceNow)).toHaveClass("sr-only");
    expect(screen.getByText(id.ui.priceWas)).toHaveClass("sr-only");
    expect(container.textContent).toContain("Rp100.000");
  });

  it("TC-CMP-02 shows one price without a sale, or when the sale is not lower", () => {
    const { rerender } = render(<Price price={150000} />);
    expect(screen.getByText("Rp150.000").tagName).toBe("SPAN");
    expect(screen.queryByText(id.ui.priceWas)).not.toBeInTheDocument();
    rerender(<Price price={150000} salePrice={150000} />);
    expect(screen.queryByRole("deletion")).not.toBeInTheDocument();
    rerender(<Price price={150000} salePrice={null} />);
    expect(screen.queryByText(id.ui.priceNow)).not.toBeInTheDocument();
  });
});

describe("QuotaBar", () => {
  it("TC-CMP-03 renders nothing without a quota", () => {
    const { container } = render(<QuotaBar sold={5} quota={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("TC-CMP-03 shows text and a progressbar", () => {
    render(<QuotaBar sold={42} quota={200} />);
    expect(screen.getByText("Terjual 42 dari 200")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Terjual 42 dari 200" })).toHaveAttribute("aria-valuenow", "21");
  });

  it("TC-CMP-03 warns above 85 percent and says Habis at the quota", () => {
    const { rerender } = render(<QuotaBar sold={180} quota={200} />);
    expect(screen.getByText(new RegExp(id.ui.almostGone))).toBeInTheDocument();
    expect(screen.getByText(/Terjual 180/).className).toContain("text-warning");
    rerender(<QuotaBar sold={200} quota={200} />);
    expect(screen.getByText(id.ui.soldOut)).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    rerender(<QuotaBar sold={0} quota={0} />);
    expect(screen.getByText(id.ui.soldOut)).toBeInTheDocument();
  });
});

describe("QuantityStepper", () => {
  function Harness({ max = 5 as number | null }) {
    const [v, setV] = useState(1);
    return <QuantityStepper value={v} onChange={setV} max={max} />;
  }

  it("TC-CMP-04 stays inside 1 and max with buttons", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const minus = screen.getByRole("button", { name: id.ui.qtyDecrease });
    const plus = screen.getByRole("button", { name: id.ui.qtyIncrease });
    expect(minus).toBeDisabled();
    for (let i = 0; i < 8; i++) if (!(plus as HTMLButtonElement).disabled) await user.click(plus);
    expect(screen.getByRole("textbox", { name: id.ui.qty })).toHaveValue("5");
    expect(plus).toBeDisabled();
    expect(plus.className).toContain("h-11");
    expect(plus.className).toContain("w-11");
  });

  it("TC-CMP-04 clamps typed values on blur and ignores text", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole("textbox", { name: id.ui.qty });
    await user.clear(input);
    await user.type(input, "9");
    await user.tab();
    expect(input).toHaveValue("5");
    await user.clear(input);
    await user.type(input, "0");
    await user.tab();
    expect(input).toHaveValue("1");
    await user.clear(input);
    await user.type(input, "ab");
    expect(input).toHaveValue("");
    await user.tab();
    expect(input).toHaveValue("1");
  });

  it("TC-CMP-04 announces changes and allows 99 without a max", async () => {
    const user = userEvent.setup();
    render(<Harness max={null} />);
    const input = screen.getByRole("textbox", { name: id.ui.qty });
    await user.clear(input);
    await user.type(input, "500");
    await user.tab();
    expect(input).toHaveValue("99");
    expect(screen.getByRole("status")).toHaveTextContent(id.ui.qtyValue(99));
  });
});

describe("placeholders and tags", () => {
  it("TC-CMP-05 ImagePlaceholder is an image with the name and a type pattern", () => {
    const { container, rerender } = render(<ImagePlaceholder name="Claret" type="hamper" />);
    const svg = screen.getByRole("img", { name: "Claret" });
    expect(svg.textContent).toContain("C");
    expect(container.querySelector('[data-pattern="ribbon"]')).toBeTruthy();
    expect(container.querySelector('[data-pattern="dots"]')).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    rerender(<ImagePlaceholder name="soap" type="single" />);
    expect(screen.getByRole("img", { name: "soap" }).textContent).toContain("S");
    expect(container.querySelector('[data-pattern="dots"]')).toBeTruthy();
    expect(container.querySelector('[data-pattern="ribbon"]')).toBeNull();
  });

  it("TC-CMP-05 uses tokens only, no fixed colors", () => {
    const { container } = render(<ImagePlaceholder name="Claret" />);
    expect(container.innerHTML).not.toMatch(/#[0-9a-f]{3,6}|rgb\(/i);
    expect(container.innerHTML).toContain("var(--ph-from)");
  });

  it("TC-CMP-05 two placeholders do not share a gradient id", () => {
    const { container } = render(
      <>
        <ImagePlaceholder name="A" />
        <ImagePlaceholder name="B" />
      </>
    );
    const ids = Array.from(container.querySelectorAll("linearGradient")).map((n) => n.id);
    expect(new Set(ids).size).toBe(2);
  });

  it("TC-CMP-05 handles an empty name", () => {
    render(<ImagePlaceholder name="  " />);
    expect(screen.getByRole("img").textContent).toContain("H");
  });

  it("TC-CMP-06 BannerPlaceholder shows the headline and a button slot", () => {
    render(
      <BannerPlaceholder>
        <Button pill>Belanja</Button>
      </BannerPlaceholder>
    );
    expect(screen.getByText(id.ui.placeholderHeadline)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Belanja" })).toBeInTheDocument();
  });

  it.each([
    ["featured", "Unggulan"],
    ["new", "Baru"],
    ["sale", "Diskon"],
  ] as const)("TC-CMP-06 Tag %s has an icon and text", (name, text) => {
    const { container } = render(<Tag name={name} />);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("buyer strings", () => {
  it("TC-CMP-07 new buyer components have no English UI text", () => {
    const dir = join(__dirname, "../components/shared");
    const files = readdirSync(dir).filter((f) => /^(Price|QuotaBar|QuantityStepper|ImagePlaceholder|Tag)\.tsx$/.test(f));
    expect(files).toHaveLength(5);
    const english = /\b(Sold out|Quantity|Increase|Decrease|Featured|New product|Sale)\b/;
    for (const f of files) {
      expect(statSync(join(dir, f)).isFile()).toBe(true);
      expect(readFileSync(join(dir, f), "utf8"), f).not.toMatch(english);
    }
  });
});
