import { createIdeaApiHandler } from "../server/apiHandler.js";
import { handleEnhanceRequest } from "../server/handleAnalyzeRequest.js";

export default createIdeaApiHandler(
  handleEnhanceRequest,
  "Could not enhance this idea.",
);
