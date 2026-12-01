import { model } from "@medusajs/framework/utils"

const SearchQueryAnalytics = model
  .define("luxe_search_query_analytics", {
    id: model.id().primaryKey(),
    query: model.text(),
    result_count: model.number(),
  })
  .indexes([
    {
      on: ["created_at"],
    },
    {
      on: ["query", "created_at"],
    },
  ])

export default SearchQueryAnalytics
