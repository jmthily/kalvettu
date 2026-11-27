/** Detect city/country from browser geolocation (optional, user must allow). */
export async function detectLocationLabel(): Promise<string> {
  if (!navigator.geolocation) {
    throw new Error("Location is not supported in this browser");
  }

  const position = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 12000,
      maximumAge: 300000,
    });
  });

  const { latitude, longitude } = position.coords;
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
    { headers: { Accept: "application/json" } }
  );

  if (!res.ok) throw new Error("Could not look up location");

  const data = (await res.json()) as {
    address?: {
      city?: string;
      town?: string;
      village?: string;
      state?: string;
      country?: string;
    };
  };

  const place =
    data.address?.city ||
    data.address?.town ||
    data.address?.village ||
    data.address?.state;
  const country = data.address?.country;

  if (place && country) return `${place}, ${country}`;
  if (country) return country;
  return `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`;
}
