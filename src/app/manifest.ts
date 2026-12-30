import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kenterminal", short_name: "Kenterminal", start_url: "/", display: "standalone", background_color: "#06080b", theme_color: "#06080b",
    icons: [192, 512].map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png" })),
  };
}
