import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { LUXE_STOREFRONT_SETTINGS_MODULE } from "../modules/luxe-storefront-settings/constants"
import type LuxeStorefrontSettingsService from "../modules/luxe-storefront-settings/service"
import type { StorefrontSettings } from "../data/luxe-storefront-settings"

type SettingsRecord = Awaited<
  ReturnType<LuxeStorefrontSettingsService["listSettings"]>
>[number]

const saveSettingsStep = createStep<
  { settings: StorefrontSettings },
  SettingsRecord,
  { createdId?: string; previous?: SettingsRecord }
>(
  "save-settings",
  async ({ settings }, { container }: { container: MedusaContainer }) => {
    const service = container.resolve<LuxeStorefrontSettingsService>(
      LUXE_STOREFRONT_SETTINGS_MODULE,
    )
    const existing = (await service.listSettings({ key: "storefront" }))[0]

    if (existing) {
      const [updated] = await service.updateSettings([
        {
          selector: { id: existing.id },
          data: { settings },
        },
      ])
      if (!updated) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "Storefront settings update returned no record.",
        )
      }
      return new StepResponse(updated, { previous: existing })
    }

    const created = await service.createSettings({
      key: "storefront",
      settings,
    })
    return new StepResponse(created, { createdId: created.id })
  },
  async (
    compensation,
    { container }: { container: MedusaContainer },
  ) => {
    if (!compensation) {
      return
    }
    const service = container.resolve<LuxeStorefrontSettingsService>(
      LUXE_STOREFRONT_SETTINGS_MODULE,
    )
    if (compensation.createdId) {
      await service.deleteSettings(compensation.createdId)
    } else if (compensation.previous) {
      await service.updateSettings({
        selector: { id: compensation.previous.id },
        data: { settings: compensation.previous.settings },
      })
    }
  },
)

export const saveLuxeStorefrontSettingsWorkflow = createWorkflow(
  "save-luxe-storefront-settings",
  function (input: { settings: StorefrontSettings }) {
    const settings = saveSettingsStep(input)
    return new WorkflowResponse({ settings })
  },
)
