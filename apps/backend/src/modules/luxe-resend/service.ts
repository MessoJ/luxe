import type { Logger, NotificationTypes } from "@medusajs/framework/types";
import {
  AbstractNotificationProviderService,
  MedusaError,
} from "@medusajs/framework/utils";
import { isDiscreetEmailTemplateName, renderDiscreetEmail } from "./templates";

type InjectedDependencies = { logger: Logger };
type ProviderOptions = { api_key: string; from: string };

export class LuxeResendNotificationProviderService extends AbstractNotificationProviderService {
  static identifier = "luxe-resend";

  private readonly logger_: Logger;
  private readonly options_: ProviderOptions;

  constructor({ logger }: InjectedDependencies, options: ProviderOptions) {
    super();
    this.logger_ = logger;
    this.options_ = options;
  }

  static validateOptions(options: Record<string, unknown>): void {
    if (
      typeof options.api_key !== "string" ||
      !options.api_key.trim() ||
      typeof options.from !== "string" ||
      !options.from.trim()
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Luxe email delivery requires a Resend API key and verified sender address.",
      );
    }
  }

  async send(
    notification: NotificationTypes.ProviderSendNotificationDTO,
  ): Promise<NotificationTypes.ProviderSendNotificationResultsDTO> {
    if (!isDiscreetEmailTemplateName(notification.template)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The requested Luxe email template is not available.",
      );
    }

    const email = renderDiscreetEmail(
      notification.template,
      (notification.data ?? {}) as Record<string, unknown>,
    );
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.options_.api_key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.options_.from,
        to: notification.to,
        subject: email.subject,
        text: email.text,
        html: email.html,
      }),
    });

    if (!response.ok) {
      this.logger_.error("Luxe email delivery failed with Resend.");
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "The email could not be sent. Check the sender configuration and try again.",
      );
    }

    const result = (await response.json()) as { id?: unknown };
    if (typeof result.id !== "string" || !result.id) {
      this.logger_.error("Resend accepted an email without returning an ID.");
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "The email service did not return a delivery ID.",
      );
    }

    return { id: result.id };
  }
}
