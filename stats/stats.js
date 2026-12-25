const countries = new Intl.DisplayNames(["en"], { type: "region" });
for (const place of document.querySelectorAll("[data-country]"))
  if (/^[A-Z]{2}$/.test(place.textContent))
    place.textContent = countries.of(place.textContent);
