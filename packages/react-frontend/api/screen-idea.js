import { createIdeaApiHandler } from "../server/apiHandler.js";
import { handleScreenRequest } from "../server/handleAnalyzeRequest.js";

export default createIdeaApiHandler(
  handleScreenRequest,
  "Could not review this idea.",
);
