
import { useState } from "react";
import { CalendarDays, MapPin, Send } from "lucide-react";

function CollectionRequest( {onBack} ) {
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    location: "",
    wasteType: "General Waste",
    date: "",
  });
  const [successMessage, setSuccessMessage] = useState("");

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  }

  


async function handleSubmit(event) {
  event.preventDefault();
  setSuccessMessage("");

  const cleanPhone = formData.phone.replace(/[\s-]/g, "");

  if (!/^(?:\+254|254|0)?[17]\d{8}$/.test(cleanPhone)) {
    alert("Please enter a valid Kenyan mobile number, e.g. 0712345678.");
    return;
  }

  try {
    const response = await fetch("http://localhost:5000/api/requests", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: formData.name,
        phone: cleanPhone,
        location: formData.location,
        waste_type: formData.wasteType,
        collection_date: formData.date,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Could not submit your request.");
    }

    setSuccessMessage(
      `Thank you, ${formData.name}! Your collection request has been saved successfully. Request ID: ${result.requestId}`
    );

    setFormData({
      name: "",
      phone: "",
      location: "",
      wasteType: "General Waste",
      date: "",
    });
  } catch (error) {
    console.error("Submission error:", error);
    alert(
      error.message ||
      "Could not connect to the server. Please try again."
    );
  }
}




  return (
    <section className="min-h-screen bg-gray-50 px-5 py-16">
      <div className="mx-auto max-w-2xl">
        <div className="mx-auto mb-4 max-w-2xl">

  <button
    type="button"
    onClick={onBack}
    className="rounded-lg border border-green-700 px-4 py-2 font-semibold text-green-700 hover:bg-green-50"
  >
    ← Back to Home
  </button>

</div>
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
            <CalendarDays className="h-8 w-8 text-green-700" />
          </div>

          <h1 className="mt-4 text-3xl font-extrabold text-green-900">
            Request Waste Collection
          </h1>

          <p className="mt-3 text-gray-600">
            Fill in the details below to request waste collection
            in your community.
          </p>
        </div>

        {successMessage && (
  <div
    role="status"
    className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-green-800"
  >
    {successMessage}
  </div>
)}

        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <div>
            <label className="mb-2 block font-semibold">
              Full Name
            </label>
            <input
              required
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Enter your full name"
              className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
            />
          </div>

          <div>
            <label className="mb-2 block font-semibold">
              Phone Number
            </label>
            <input
              required
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="e.g. 0712345678"
              className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
            />
          </div>

          <div>
            <label className="mb-2 block font-semibold">
              Collection Location
            </label>
            <div className="relative">
              <MapPin className="absolute left-3 top-3.5 h-5 w-5 text-gray-400" />
              <input
                required
                name="location"
                value={formData.location}
                onChange={handleChange}
                placeholder="e.g. Nyali, Mombasa"
                className="w-full rounded-lg border border-gray-300 py-3 pl-10 pr-4 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block font-semibold">
              Type of Waste
            </label>
            <select
              name="wasteType"
              value={formData.wasteType}
              onChange={handleChange}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 outline-none focus:border-green-600"
            >
              <option>General Waste</option>
              <option>Recyclable Waste</option>
              <option>Organic Waste</option>
              <option>Bulky Waste</option>
            </select>
          </div>

          <div>
            <label className="mb-2 block font-semibold">
              Preferred Collection Date
            </label>
            <input
              required
              type="date"
              name="date"
             min={new Date().getFullYear() + "-" + String(new Date().getMonth() + 1).padStart(2, "0") + "-" + String(new Date().getDate()).padStart(2, "0")}
              value={formData.date}
              onChange={handleChange}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"
            />
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-700 px-6 py-3 font-bold text-white transition hover:bg-green-800"
          >
            <Send className="h-5 w-5" />
            Submit Collection Request
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-gray-500">
          Demo only: requests are not yet saved to a database.
        </p>
      </div>
    </section>
  );
}

export default CollectionRequest;
