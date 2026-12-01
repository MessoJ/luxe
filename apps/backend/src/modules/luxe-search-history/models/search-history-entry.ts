import { model } from "@medusajs/framework/utils"

const SearchHistoryEntry = model
  .define("luxe_search_history_entry", {
    id: model.id().primaryKey(),
    customer_id: model.text(),
    query: model.text(),
    normalized_query: model.text(),
  })
  .indexes([
    {
      on: ["customer_id", "created_at"],
    },
  ])

export default SearchHistoryEntry
