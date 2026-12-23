import type { Creative } from "@prisma/client";
import { Field, TextArea, Select, FormError, enumOptions } from "@/components/form";
import { MediaUpload } from "@/components/MediaUpload";

export function CreativeForm({
  action,
  creative,
  error,
}: {
  action: (formData: FormData) => void;
  creative?: Creative;
  error?: string;
}) {
  return (
    <form action={action} className="card max-w-2xl space-y-4 p-6">
      <FormError message={error} />
      <Field
        label="Title"
        name="title"
        required
        defaultValue={creative?.title}
      />
      <TextArea
        label="Description"
        name="description"
        defaultValue={creative?.description}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <MediaUpload
          label="Image"
          name="imageUrl"
          kind="image"
          defaultValue={creative?.imageUrl}
        />
        <MediaUpload
          label="Video"
          name="videoUrl"
          kind="video"
          defaultValue={creative?.videoUrl}
          hint="YouTube link (rendered as embed) or a direct/Cloudinary .mp4"
        />
        <Field
          label="Destination URL"
          name="destinationUrl"
          required
          defaultValue={creative?.destinationUrl}
          placeholder="https://advertiser.example.com"
        />
        <Field
          label="CTA Text"
          name="ctaText"
          defaultValue={creative?.ctaText}
          placeholder="Learn more"
        />
        <Select
          label="Creative Type"
          name="creativeType"
          options={enumOptions(["IMAGE", "VIDEO", "NATIVE", "HTML"])}
          defaultValue={creative?.creativeType}
        />
        <Select
          label="Slot Format (which placements it serves)"
          name="format"
          options={enumOptions([
            "BANNER",
            "CARD",
            "NATIVE",
            "SIDEBAR",
            "VIDEO",
            "SKYSCRAPER",
            "SCREENX",
          ])}
          defaultValue={creative?.format}
        />
        <div className="grid grid-cols-2 gap-2">
          <Field
            label="Width"
            name="width"
            type="number"
            defaultValue={creative?.width ?? undefined}
          />
          <Field
            label="Height"
            name="height"
            type="number"
            defaultValue={creative?.height ?? undefined}
          />
        </div>
        <Select
          label="Approval Status"
          name="approvalStatus"
          options={enumOptions(["PENDING", "APPROVED", "REJECTED"])}
          defaultValue={creative?.approvalStatus}
        />
        <Select
          label="Status"
          name="status"
          options={enumOptions(["ACTIVE", "INACTIVE"])}
          defaultValue={creative?.status}
        />
      </div>
      <button type="submit" className="btn-primary">
        Save Creative
      </button>
    </form>
  );
}
