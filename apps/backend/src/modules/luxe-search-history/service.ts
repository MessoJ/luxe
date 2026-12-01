import { MedusaService } from "@medusajs/framework/utils"
import SearchHistoryEntry from "./models/search-history-entry"
import SearchQueryAnalytics from "./models/search-query-analytics"

class LuxeSearchHistoryModuleService extends MedusaService({
  SearchHistoryEntry,
  SearchQueryAnalytics,
}) {}

export default LuxeSearchHistoryModuleService
