import { API_URL, api } from "../config";


import { useEffect, useState } from "react";

import {

  CalendarDays,

  MapPin,

  Send,

  LocateFixed,

  Navigation,

} from "lucide-react";



import LocationPickerMap from "../components/LocationPickerMap";



function CollectionRequest({ onBack }) {

  const [formData, setFormData] = useState({

    name: "",

    phone: "",

    location: "",

    estate: "",

    building_name: "",

    house_number: "",

    landmark: "",

    directions: "",

    wasteType: "General Waste",

    date: "",

  });



  const [position, setPosition] = useState(null);

  const [gpsMessage, setGpsMessage] = useState("");

  const [gpsLoading, setGpsLoading] = useState(false);

  const [successMessage, setSuccessMessage] = useState("");



  const [areas, setAreas] = useState({ zones: [], estates: [] });
  const [zoneId, setZoneId] = useState("");

  // The form still works if the area list cannot be loaded.
  useEffect(() => {
    api("/api/areas").then(setAreas).catch(() => {});
  }, []);

  function handleChange(event) {

    const { name, value } = event.target;



    setFormData((previousData) => ({

      ...previousData,

      [name]: value,

    }));

  }



  // Capture the device's current GPS location.

  function getCurrentLocation() {

    setGpsMessage("");



    if (!navigator.geolocation) {

      setGpsMessage(

        "Your browser does not support GPS location."

      );

      return;

    }



    setGpsLoading(true);



    navigator.geolocation.getCurrentPosition(

      (location) => {

        const latitude = location.coords.latitude;

        const longitude = location.coords.longitude;



        setPosition([latitude, longitude]);



        setGpsMessage(

          "Your current location has been captured. You can adjust the pin on the map."

        );



        setGpsLoading(false);

      },

      (error) => {

        let message = "Unable to get your location.";



        if (error.code === 1) {

          message =

            "Location permission was denied. Allow location access in your browser settings.";

        } else if (error.code === 2) {

          message =

            "Your current location could not be determined. Try again or select a point on the map.";

        } else if (error.code === 3) {

          message =

            "Location request timed out. Please try again.";

        }



        setGpsMessage(message);

        setGpsLoading(false);

      },

      {

        enableHighAccuracy: true,

        timeout: 15000,

        maximumAge: 0,

      }

    );

  }



  async function handleSubmit(event) {

    event.preventDefault();



    setSuccessMessage("");



    const cleanPhone = formData.phone.replace(/[\s-]/g, "");



    if (!/^(?:\+254|254|0)?[17]\d{8}$/.test(cleanPhone)) {

      alert(

        "Please enter a valid Kenyan mobile number, e.g. 0712345678."

      );

      return;

    }



    try {

      const token = sessionStorage.getItem("residentToken");



      const response = await fetch(

        `${API_URL}/api/requests`,

        {

          method: "POST",

          headers: {

            "Content-Type": "application/json",

            ...(token

              ? { Authorization: `Bearer ${token}` }

              : {}),

          },

          body: JSON.stringify({

            name: formData.name,

            phone: cleanPhone,

            location: formData.location,

            estate: formData.estate,
            zone_id: zoneId || null,

            building_name: formData.building_name,

            house_number: formData.house_number,

            landmark: formData.landmark,

            directions: formData.directions,

            latitude: position ? position[0] : null,

            longitude: position ? position[1] : null,

            waste_type: formData.wasteType,

            collection_date: formData.date,

          }),

        }

      );



      const result = await response.json();



      if (!response.ok) {

        throw new Error(

          result.message ||

          result.errors?.join(" ") ||

          "Could not submit your request."

        );

      }



      setSuccessMessage(

        `Thank you, ${formData.name}! Your collection request has been saved successfully. Request ID: ${result.requestId}`

      );



      setFormData({

        name: "",

        phone: "",

        location: "",

        estate: "",

        building_name: "",

        house_number: "",

        landmark: "",

        directions: "",

        wasteType: "General Waste",

        date: "",

      });



      setPosition(null);

      setZoneId("");

      setGpsMessage("");

    } catch (error) {

      console.error("Submission error:", error);



      alert(

        error.message ||

        "Could not connect to the server. Please try again."

      );

    }

  }



  const today = new Date();

  const minimumDate =

    `${today.getFullYear()}-${String(

      today.getMonth() + 1

    ).padStart(2, "0")}-${String(

      today.getDate()

    ).padStart(2, "0")}`;



  return (

    <section className="min-h-screen bg-gray-50 px-5 py-10 sm:py-16">

      <div className="mx-auto max-w-3xl">



        <div className="mb-6">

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

            Provide your contact information and collection location.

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

          className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8"

        >



          {/* CUSTOMER INFORMATION */}

          <div>

            <h2 className="mb-4 text-xl font-bold text-green-900">

              Customer Information

            </h2>



            <div className="space-y-4">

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

            </div>

          </div>



          <div className="border-t pt-5">

            <h2 className="mb-2 text-xl font-bold text-green-900">

              Collection Location

            </h2>



            <p className="mb-4 text-sm text-gray-600">

              Give the team enough information to find your collection point.

              A formal street address is not required.

            </p>



            <div className="space-y-4">



              <div>

                <label className="mb-2 block font-semibold">

                  Area or Location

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
                <label htmlFor="zone" className="mb-2 block font-semibold">
                  Zone
                </label>
                <select
                  id="zone"
                  value={zoneId}
                  onChange={(event) => setZoneId(event.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 outline-none focus:border-green-600"
                >
                  <option value="">I am not sure</option>
                  {areas.zones.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name}
                    </option>
                  ))}
                </select>
                <datalist id="estate-list">
                  {areas.estates
                    .filter((estate) => !zoneId || String(estate.zone_id) === zoneId)
                    .map((estate) => (
                      <option key={estate.id} value={estate.name} />
                    ))}
                </datalist>
              </div>

              <div>

                <label className="mb-2 block font-semibold">

                  Estate or Neighbourhood

                </label>



                <input

                  name="estate"
                  list="estate-list"

                  value={formData.estate}

                  onChange={handleChange}

                  placeholder="e.g. Kongowea, Bamburi, Nyali"

                  className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"

                />

              </div>



              <div>

                <label className="mb-2 block font-semibold">

                  Building or Apartment Name

                </label>



                <input

                  name="building_name"

                  value={formData.building_name}

                  onChange={handleChange}

                  placeholder="e.g. Sunrise Apartments"

                  className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"

                />

              </div>



              <div>

                <label className="mb-2 block font-semibold">

                  House or Unit Number

                </label>



                <input

                  name="house_number"

                  value={formData.house_number}

                  onChange={handleChange}

                  placeholder="e.g. Block B, House 12"

                  className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"

                />

              </div>



              <div>

                <label className="mb-2 block font-semibold">

                  Nearby Landmark

                </label>



                <input

                  name="landmark"

                  value={formData.landmark}

                  onChange={handleChange}

                  placeholder="e.g. Near City Mall"

                  className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"

                />

              </div>



              <div>

                <label className="mb-2 block font-semibold">

                  Additional Directions

                </label>



                <textarea

                  name="directions"

                  value={formData.directions}

                  onChange={handleChange}

                  rows={3}

                  placeholder="Explain how the driver can reach your collection point."

                  className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"

                />

              </div>



            </div>

          </div>



          {/* GPS LOCATION */}

          <div className="border-t pt-5">

            <h2 className="mb-2 text-xl font-bold text-green-900">

              Select Your Exact Location

            </h2>



            <p className="mb-4 text-sm text-gray-600">

              Use your device's GPS or tap anywhere on the map to place

              your collection pin.

            </p>



            <button

              type="button"

              onClick={getCurrentLocation}

              disabled={gpsLoading}

              className="mb-4 flex w-full items-center justify-center gap-2 rounded-lg bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"

            >

              <LocateFixed className="h-5 w-5" />



              {gpsLoading

                ? "Finding your location..."

                : "Use My Current Location"}

            </button>



            {gpsMessage && (

              <p

                role="status"

                className="mb-4 text-sm text-gray-700"

              >

                {gpsMessage}

              </p>

            )}



            <LocationPickerMap

              position={position}

              onPositionChange={setPosition}

            />



            {position ? (

              <div className="mt-3 rounded-lg bg-green-50 p-3 text-sm text-green-900">

                <p className="font-semibold">

                  <Navigation className="mr-1 inline h-4 w-4" />

                  Collection pin selected

                </p>



                <p>

                  Latitude: {position[0].toFixed(7)}

                </p>



                <p>

                  Longitude: {position[1].toFixed(7)}

                </p>

              </div>

            ) : (

              <p className="mt-3 text-sm text-amber-700">

                No GPS point selected yet. You can select one on the map

                or use your current location.

              </p>

            )}

          </div>



          {/* COLLECTION DETAILS */}

          <div className="border-t pt-5">

            <h2 className="mb-4 text-xl font-bold text-green-900">

              Collection Details

            </h2>



            <div className="space-y-4">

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

                  min={minimumDate}

                  value={formData.date}

                  onChange={handleChange}

                  className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-green-600"

                />

              </div>

            </div>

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

          Your collection requests are securely submitted to WasteSmart.

        </p>

      </div>

    </section>

  );

}



export default CollectionRequest;
