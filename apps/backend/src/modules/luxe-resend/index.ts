import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import { LuxeResendNotificationProviderService } from "./service";

export default ModuleProvider(Modules.NOTIFICATION, {
  services: [LuxeResendNotificationProviderService],
});
