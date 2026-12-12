/** Gjør renholder-appen installerbar på hjemskjermen (PWA). */
export function GET() {
  return Response.json(
    {
      name: "Fjordly Renhold",
      short_name: "Renhold",
      start_url: "/renhold",
      scope: "/renhold",
      display: "standalone",
      background_color: "#fcfbf8",
      theme_color: "#0f3d3e",
      icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
    },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
}
