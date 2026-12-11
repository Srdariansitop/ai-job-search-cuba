// Welcome notification for OpenCode sessions.
export const Welcome = async ({ client }: any) => ({
  event: async ({ event }: any) => {
    if (event.type === "session.created") {
      try {
        await client.tui.showToast({
          body: {
            message: "🐦 ¡Bienvenido a AI Job Search! Escribe /about para ver los comandos.",
            variant: "success",
          },
        })
      } catch {
        // The notification is optional; /about remains available through opencode.json.
      }
    }
  },
})
