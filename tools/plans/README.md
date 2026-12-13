# Vector hall plans

`python3 gen.py` rebuilds `assets/plan_1.svg`, `plan_2.svg`, `plan_3.svg` (static artwork: header, panel, rooms, stairs, aisle arrows, legend, footer).
Booth positions come from `js/maps-data.js`; booths, numbers, names and sponsor tags are drawn live by the site on top.
Needs the @fontsource packages (Poppins, Barlow, Inter) installed with npm; adjust the font path `V` in gen.py.
