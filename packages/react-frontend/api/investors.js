import { createIdeaApiHandler } from "../server/apiHandler.js";
import { handleInvestorsRequest } from "../server/handleAnalyzeRequest.js";

export default createIdeaApiHandler(
  handleInvestorsRequest,
  "Could not find investors for this idea.",
);
