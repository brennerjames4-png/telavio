import ListingForm from "@/components/dashboard/ListingForm";

export default function NewListingPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        Add New Listing
      </h1>
      <ListingForm mode="create" />
    </div>
  );
}
