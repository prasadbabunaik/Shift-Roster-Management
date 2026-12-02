import { GovLoader } from "@/components/gov-loader";

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <GovLoader size="inline" theme="paper" label="Loading" sublabel="Please wait…" />
    </div>
  );
}
