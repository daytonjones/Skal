export type Guide = { title: string; intro?: string; steps: { title: string; body: string }[] };

export const MAKING_MEAD: Guide = {
  title: "How to Make Mead",
  intro: "Here's a basic guide to making mead. Mead is honey and water, fermented by yeast.",
  steps: [
    { title: "1. Gather your things", body: "For a one-gallon batch you need about 3 pounds of honey, water, a packet of wine or mead yeast, a glass jug, an airlock and a siphon tube." },
    { title: "2. Clean and sanitize", body: "Clean everything that will touch the mead, then sanitize it. This matters more than anything else." },
    { title: "3. Mix the honey and water", body: "Dissolve the honey in some warm water, pour it into the jug and top up with cool water, leaving room at the top for foam. Shake or stir well." },
    { title: "4. Add the yeast", body: "Once the mixture is at room temperature, add the yeast. Fit the airlock, which lets gas out and keeps bugs and air from getting in." },
    { title: "5. Let it ferment", body: "Keep the jug somewhere out of the sun with a steady, comfortable temperature. It will bubble for a few weeks. Feeding the yeast a little nutrient in the first week helps it along." },
    { title: "6. Move it off the sediment", body: "When the bubbling has mostly stopped, siphon the mead into a clean jug and leave the sludge behind. Fill close to the top and refit the airlock." },
    { title: "7. Wait", body: "Let it sit for a few months until it clears. Siphon it again if more sediment builds up." },
    { title: "8. Bottle it", body: "Bottle only when fermentation has completely finished, otherwise bottles can burst. Checking with a hydrometer is the sure way to know." },
    { title: "9. Age and enjoy", body: "Mead usually gets smoother with time. Store the bottles somewhere cool and dark, and taste one every few months." },
  ],
};

export const GUIDES: Guide[] = [
  {
    title: "Reading a Hydrometer",
    steps: [
      {
        title: "1. Take a clean sample",
        body: "Sanitize the hydrometer and test jar, then draw a sample without contaminating the batch.",
      },
      {
        title: "2. Spin it",
        body: "Spin the hydrometer to shed bubbles, which make it read high. Make sure it floats freely and doesn't touch the sides.",
      },
      {
        title: "3. Read at eye level",
        body: "Read where the flat surface of the liquid crosses the scale. Ignore the meniscus curving up the glass and stem.",
      },
      {
        title: "4. Correct for temperature",
        body: "Check your hydrometer's calibration temperature (usually 60°F or 68°F). Warmer samples read low; colder samples read high.",
      },
      {
        title: "5. Record OG and FG",
        body: "Record the original gravity (OG) before pitching yeast. Record the final gravity (FG) when two readings several days apart match.",
      },
      {
        title: "6. Check the calibration",
        body: "Distilled water at the calibration temperature should read 1.000. If it doesn't, apply the offset to your readings.",
      },
    ],
  },
  {
    title: "Refractometer",
    intro: "Measures sugar from a few drops, in °Bx.",
    steps: [
      { title: "1. Calibrate", body: "Put distilled water on the prism and set the scale to 0 °Bx with the adjustment screw." },
      { title: "2. Sample", body: "Stir the must well first, since honey settles. Put two or three drops on the prism and close the cover so there are no bubbles." },
      { title: "3. Read", body: "Point it at a light and read where the blue area meets the white." },
      { title: "4. Mind the temperature", body: "Models with automatic temperature compensation (ATC) only correct within their stated range. Let the sample and the instrument reach room temperature." },
      { title: "5. Do not trust it once fermentation starts", body: "Alcohol bends light differently from water, so a raw reading shows more sugar than is really there. Use a hydrometer for FG, or run the original and current Brix through a refractometer correction calculator. Skål's Brix calculator does not make this correction." },
      { title: "6. Clean it", body: "Wipe the prism with a damp soft cloth and dry it. Do not dunk it." },
    ],
  },
  {
    title: "Thermometer",
    intro: "Fermentation temperature affects yeast health and flavor.",
    steps: [
      { title: "1. Measure the must", body: "Room temperature is not enough: active fermentation can run several degrees warmer. A stick-on strip or probe on the fermenter is handy." },
      { title: "2. Stay in your yeast's range", body: "Check the Yeast Reference. Skål warns when the latest logged temperature is above 80°F or below 58°F." },
      { title: "3. Check the calibration", body: "A probe in a glass of ice water should read 32°F." },
    ],
  },
  {
    title: "pH meter or strips",
    intro: "Shows how acidic the must is to the yeast.",
    steps: [
      { title: "1. Calibrate a meter", body: "Use pH 7.00 and 4.01 buffer solutions, following the meter's instructions." },
      { title: "2. Measure", body: "Rinse the probe, dip it in a degassed sample and wait for the number to settle. Strips are cheaper but much less precise." },
      { title: "3. Read the result", body: "Mead has little natural buffering, so pH can drop quickly early in fermentation. Around 3.5 to 4.0 is comfortable; below about 3.0 yeast can stall." },
      { title: "4. Store it wet", body: "Keep the probe in storage solution, never in distilled water." },
    ],
  },
  {
    title: "Acid test kit (TA)",
    intro: "Titratable acidity is how much acid you taste, which pH does not tell you.",
    steps: [
      { title: "1. Sample", body: "Degas the sample, because dissolved CO2 reads as acid. Measure the amount your kit calls for." },
      { title: "2. Titrate", body: "Add the indicator, then add sodium hydroxide a little at a time, swirling, until the color change holds." },
      { title: "3. Calculate", body: "Use your kit's formula. Results are usually given as grams per liter of tartaric acid." },
      { title: "4. Adjust to taste", body: "Do this after fermentation, in small steps, tasting as you go." },
    ],
  },
  {
    title: "Brix vs. gravity",
    intro: "Both measure how much is dissolved in your must, on different scales.",
    steps: [
      { title: "What they are", body: "Specific gravity (SG) is the density of the liquid compared with water, so water is 1.000. Brix (°Bx) is the percentage of sugar by weight: 20 °Bx is about 20 g of sugar in 100 g of liquid." },
      { title: "Converting", body: "As a rough guide, SG points are about Brix × 4, so 20 °Bx is about 1.080 (more precisely 1.083). The Calculators convert between them." },
      { title: "Use gravity when", body: "You need FG, ABV or a stall check, or are following a recipe written in SG. Read it with a hydrometer. Skål records OG and FG as gravity." },
      { title: "Use Brix when", body: "You want a quick starting reading from a few drops, or are working out nutrient additions such as TOSNA. Read it with a refractometer." },
    ],
  },
];
