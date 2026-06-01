// Dynamic configuration helper for AI-DOS
export async function getFirebaseConfig() {
  try {
    const res = await fetch("/api/firebase-config");
    if (!res.ok) {
      throw new Error("Failed to retrieve Firebase applet configuration.");
    }
    return await res.json();
  } catch (err) {
    console.error("Configuration Loader Error:", err);
    throw err;
  }
}
