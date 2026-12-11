import { createIdeaApiHandler } from "../server/apiHandler.js";
import { handleAnalyzeRequest } from "../server/handleAnalyzeRequest.js";

export default createIdeaApiHandler(
  handleAnalyzeRequest,
  "Could not analyze this idea.",
);
