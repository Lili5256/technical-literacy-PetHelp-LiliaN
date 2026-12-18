import { describe, expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { PetCard, type PetCardProps } from "@/components/pet-card";
import { PetCarousel } from "@/components/pet-carousel";

const roni: PetCardProps = {
  name: "Рони",
  species: "Собака",
  breed: "Бернский зенненхунд",
  birthDate: "2023-12-18",
  sex: "male",
  today: "2026-12-18",
};

const render = (props: Partial<PetCardProps> = {}) => renderToStaticMarkup(createElement(PetCard, { ...roni, ...props }));

describe("PetCard", () => {
  test("letter, name, breed, age and sex with a text label", () => {
    const html = render();
    expect(html).toContain(">Р</span>");
    expect(html).toContain("Рони");
    expect(html).toContain("Бернский зенненхунд");
    expect(html).not.toContain("Собака");
    expect(html).toContain("3 года");
    expect(html).toContain('aria-label="самец"');
    expect(render({ sex: "female" })).toContain('aria-label="самка"');
  });

  test("without breed, birth date and sex: species only", () => {
    const html = render({ breed: null, birthDate: null, sex: null });
    expect(html).toContain("Собака");
    expect(html).not.toContain("года");
    expect(html).not.toContain("самец");
  });

  test("pencil only with editHref", () => {
    expect(render()).not.toContain("Изменить питомца");
    const html = render({ editHref: "/?sheet=pet&pet=p1" });
    expect(html).toContain('href="/?sheet=pet&amp;pet=p1"');
    expect(html).toContain('aria-label="Изменить питомца"');
  });

  test("with href the name link covers the card; the pencil is a separate link", () => {
    const html = render({ href: "/?pet=p1", selected: true, editHref: "/?sheet=pet&pet=p1" });
    expect(html.match(/<a /g)).toHaveLength(2);
    // next/link: attribute order is not fixed.
    expect(html).toMatch(/<a aria-current="true" [^>]*href="\/\?pet=p1">Рони<\/a>/);
  });

  test("name in Display (frame: Unbounded 48), one line with an ellipsis", () => {
    const html = render({ name: "Принцесса Анастасия Вторая" });
    expect(html).toMatch(/<p class="min-w-0 flex-1 truncate font-display text-display">Принцесса Анастасия Вторая<\/p>/);
    expect(html).not.toContain("text-heading-s");
  });
});

describe("PetCarousel", () => {
  test("scrollable list, the next card peeks (5/6 width); one pet takes the full width", () => {
    const two = renderToStaticMarkup(
      createElement(PetCarousel, {
        pets: [
          { ...roni, id: "p1" },
          { ...roni, id: "p2", name: "Муза", species: "Кошка", breed: "Сиамская кошка", sex: "female" },
        ],
        today: "2026-12-18",
      }),
    );
    expect(two).toContain('aria-label="Питомцы"');
    expect(two).toContain("overflow-x-auto");
    expect(two.match(/basis-5\/6/g)).toHaveLength(2);
    // min-w-0: a long name is cut with an ellipsis instead of widening the card.
    expect(two.match(/<li class="min-w-0 shrink-0/g)).toHaveLength(2);
    expect(two).toContain("Муза");
    const one = renderToStaticMarkup(createElement(PetCarousel, { pets: [{ ...roni, id: "p1" }] }));
    expect(one).toContain("basis-full");
  });
});
