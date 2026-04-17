import ListingForm from "@/components/dashboard/ListingForm";

export default function NewListingPage() {
  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-bold text-gray-900 mb-6" style={{ letterSpacing: "-0.02em" }}>
        Add New Listing
      </h1>
      <ListingForm mode="create" />
    </div>
  );
}
