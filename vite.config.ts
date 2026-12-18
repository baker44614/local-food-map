import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { privateFeedbackApiPlugin } from "./src/server/feedback-api-plugin";

export default defineConfig({
  plugins: [react(), privateFeedbackApiPlugin()],
});
