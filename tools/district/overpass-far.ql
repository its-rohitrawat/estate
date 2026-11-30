[out:json][timeout:240];
(
  way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary)$"](28.3080,76.9450,28.4680,77.1280);
  way["highway"~"^(construction|proposed)$"](28.3080,76.9450,28.4680,77.1280);
  way["railway"](28.3080,76.9450,28.4680,77.1280);
  node["railway"="station"](28.3080,76.9450,28.4680,77.1280);
  node["place"~"^(suburb|village|town|neighbourhood|quarter)$"](28.3080,76.9450,28.4680,77.1280);
  way["landuse"~"^(forest|military|industrial|commercial|retail|residential)$"](28.3080,76.9450,28.4680,77.1280);
  way["natural"~"^(wood|scrub|water|bare_rock|heath)$"](28.3080,76.9450,28.4680,77.1280);
  way["leisure"~"^(golf_course|park|nature_reserve)$"](28.3080,76.9450,28.4680,77.1280);
  way["water"](28.3080,76.9450,28.4680,77.1280);
  nwr["amenity"~"^(hospital|university|college)$"](28.3080,76.9450,28.4680,77.1280);
  nwr["shop"="mall"](28.3080,76.9450,28.4680,77.1280);
);
out geom;
