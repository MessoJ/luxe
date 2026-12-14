import { Module } from "@medusajs/framework/utils"
import { LUXE_CONTENT_BLOCKS_MODULE } from "./constants"
import LuxeContentBlocksService from "./service"

export { LUXE_CONTENT_BLOCKS_MODULE }

export default Module(LUXE_CONTENT_BLOCKS_MODULE, {
  service: LuxeContentBlocksService,
})
