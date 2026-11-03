import React from "react";
import CollectionRequest from "./pages/CollectionRequest";
import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";

import {
  Leaf,
  Truck,
  Recycle,
  Sprout,
  AlertTriangle,
  Users,
  MapPin,
  CalendarDays,
  ArrowRight,
  CheckCircle,
  Menu,
  UserRound,
} from "lucide-react";

const services = [
  {
    title: "Regular Collection",
    description: "Scheduled waste collection for homes and businesses.",
    Icon: Truck,
  },
  {
    title: "Recycling Services",
    description: "Separate and recycle materials for a cleaner environment.",
    Icon: Recycle,
  },
  {
    title: "Organic Waste",
    description: "Composting services for organic waste.",
    Icon: Sprout,
  },
  {
    title: "Special Waste",
    description: "Safe disposal of bulky and special waste.",
    Icon: AlertTriangle,
  },
  {
    title: "Community Support",
    description: "Education and support for sustainable practices.",
    Icon: Users,
  },
];

function App() {
  const [showRequestForm, setShowRequestForm] = React.useState(false);
  const [showAdminLogin, setShowAdminLogin] = React.useState(false);
  const [backendMessage, setBackendMessage] = React.useState("");
  const [showAdminDashboard, setShowAdminDashboard] = React.useState(false);

  React.useEffect(() => {
    fetch("http://localhost:5000/")
      .then((response) => response.json())
      .then((data) => setBackendMessage(data.message))
      .catch(() => setBackendMessage("Could not connect to the backend."));
  }, []);


  if (showRequestForm) {
  return <CollectionRequest onBack={() => setShowRequestForm(false)} />;
}

if (showAdminLogin) {
  return (
    <AdminLogin
      onBack={() => setShowAdminLogin(false)}
      onLoginSuccess={() => {
        setShowAdminLogin(false);
        setShowAdminDashboard(true);
      }}
    />
  );
}


if (showAdminDashboard) {
  const token = sessionStorage.getItem("adminToken");

  if (!token) {
    setShowAdminDashboard(false);
    setShowAdminLogin(true);
    return null;
  }

  return (
    <AdminDashboard
      onBack={() => setShowAdminDashboard(false)}
    />
  );
}


  return (
    <div className="min-h-screen bg-white text-slate-800">
      {/* Navigation */}
      <header className="sticky top-0 z-50 border-b border-gray-100 bg-white">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <a href="#home" className="flex items-center gap-2">
            <Leaf className="h-9 w-9 text-green-700" />
            <div>
              <h1 className="text-2xl font-extrabold text-green-800">
                WasteSmart
              </h1>
              <p className="text-xs text-gray-500">
                Cleaner Communities, Greener Tomorrow
              </p>
            </div>
          </a>

          <div className="hidden items-center gap-7 font-medium md:flex">
            <a href="#home" className="text-green-700">Home</a>
            <a href="#about" className="hover:text-green-700">About Us</a>
            <a href="#services" className="hover:text-green-700">Services</a>
            <a href="#how-it-works" className="hover:text-green-700">Schedule</a>
            <a href="#contact" className="hover:text-green-700">Contact</a>
          </div>

          
<div className="hidden items-center gap-3 sm:flex">
  <button
    onClick={() => setShowAdminLogin(true)}
    className="rounded-lg border border-green-700 px-4 py-2 font-semibold text-green-700 hover:bg-green-50"
  >
    <UserRound className="mr-1 inline h-4 w-4" />
    Login
  </button>

  <button
    className="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white hover:bg-green-800"
  >
    Register
  </button>
</div>


          <button
            aria-label="Menu"
            className="rounded-lg p-2 text-green-800 sm:hidden"
            onClick={() => alert("Mobile menu will be added in the next step.")}
          >
            <Menu />
          </button>
        </nav>
      </header>

      <main>

        {backendMessage && (
  <p className="bg-green-100 p-3 text-center text-green-800">
    {backendMessage}
  </p>
)}
        {/* Hero */}
        <section
          id="home"
          className="relative overflow-hidden bg-linear-to-r from-green-950 via-green-900 to-green-700 text-white"
        >
          <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-20 md:grid-cols-2 md:py-28">
            <div>
              <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-green-400/40 bg-green-800 px-4 py-2 text-sm">
                <Leaf size={17} />
                Community Waste Collection
              </span>

              <h2 className="max-w-xl text-4xl font-extrabold leading-tight md:text-6xl">
                Cleaner Communities,
                <span className="block text-green-300">
                  Greener Tomorrow
                </span>
              </h2>

              <p className="mt-5 max-w-lg text-lg leading-8 text-green-50">
                We provide reliable waste collection and recycling services
                for cleaner, healthier and more sustainable communities in
                Mombasa and surrounding areas.
              </p>

              <div className="mt-8 flex flex-wrap gap-4">
               
<button
  onClick={() => setShowRequestForm(true)}
  className="rounded-lg bg-green-500 px-6 py-3 font-bold text-white hover:bg-green-400"
>
  Request Collection <ArrowRight className="ml-2 inline" size={18} />
</button>

                <a
                  href="#about"
                  className="rounded-lg border border-white px-6 py-3 font-bold hover:bg-white hover:text-green-900"
                >
                  Learn More
                </a>
              </div>
            </div>

            <div className="flex min-h-64 items-center justify-center rounded-3xl border border-white/20 bg-white/10 p-8 backdrop-blur-sm">
              <div className="text-center">
                <Truck className="mx-auto h-28 w-28 text-green-300 md:h-40 md:w-40" />
                <p className="mt-4 text-xl font-bold">
                  A cleaner Mombasa starts with you.
                </p>
                <p className="mt-2 text-green-100">
                  Collect responsibly. Recycle more.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Services */}
        <section id="services" className="mx-auto max-w-7xl px-5 py-16">
          <div className="mb-8">
            <p className="font-bold uppercase tracking-widest text-green-700">
              Our Services
            </p>
            <h2 className="mt-2 text-3xl font-extrabold md:text-4xl">
              What We Offer
            </h2>
            <p className="mt-3 max-w-2xl text-gray-600">
              Practical waste management services to keep our communities
              clean, safe and healthy.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {services.map(({ title, description, Icon }) => (
              <article
                key={title}
                className="rounded-2xl border border-gray-200 p-6 transition hover:-translate-y-1 hover:border-green-300 hover:shadow-lg"
              >
                <Icon className="h-10 w-10 text-green-700" />
                <h3 className="mt-5 font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-gray-600">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* About and statistics */}
        <section id="about" className="bg-green-50 py-16">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 lg:grid-cols-2">
            <div>
              <p className="font-bold uppercase tracking-widest text-green-700">
                About Us
              </p>
              <h2 className="mt-3 text-3xl font-extrabold md:text-4xl">
                Together for a Cleaner and Healthier Community
              </h2>
              <p className="mt-5 leading-8 text-gray-600">
                WasteSmart is a community-focused waste collection platform
                designed to make waste management easier and more efficient.
                It helps residents submit collection requests and supports
                waste teams in organizing their work.
              </p>
              <ul className="mt-5 space-y-3">
                {[
                  "Cleaner neighborhoods and healthier communities",
                  "Better organized collection schedules",
                  "More recycling and responsible disposal",
                  "A sustainable future for generations",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle className="mt-1 h-5 w-5 shrink-0 text-green-700" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                ["2,450", "Households Served"],
                ["320", "Collection Points"],
                ["12", "Collectors"],
                ["98%", "On-Time Pickup"],
              ].map(([number, label]) => (
                <div
                  key={label}
                  className="flex flex-col items-center justify-center rounded-2xl border border-green-100 bg-white p-6 text-center shadow-sm"
                >
                  <Leaf className="h-8 w-8 text-green-700" />
                  <p className="mt-3 text-3xl font-extrabold text-green-900">
                    {number}
                  </p>
                  <p className="mt-1 text-sm text-gray-600">{label}</p>
                </div>
              ))}
            </div>
          </div>
          <p className="mx-auto mt-6 max-w-7xl px-5 text-xs text-gray-500">
            Demonstration statistics only; these will be replaced with real
            database information when the backend is connected.
          </p>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-5 py-16">
          <p className="font-bold uppercase tracking-widest text-green-700">
            How It Works
          </p>
          <h2 className="mt-2 text-3xl font-extrabold md:text-4xl">
            Simple Steps to a Cleaner Community
          </h2>

          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                number: "01",
                title: "Request Collection",
                description: "Submit a request with your waste type and location.",
                Icon: CalendarDays,
              },
              {
                number: "02",
                title: "We Schedule",
                description: "Your collection request is reviewed and scheduled.",
                Icon: CheckCircle,
              },
              {
                number: "03",
                title: "We Collect",
                description: "A collector handles your waste as scheduled.",
                Icon: Truck,
              },
              {
                number: "04",
                title: "A Cleaner Community",
                description: "Waste is disposed of responsibly or recycled.",
                Icon: Recycle,
              },
            ].map(({ number, title, description, Icon }) => (
              <article key={number} className="rounded-2xl bg-gray-50 p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-green-700 font-bold text-white">
                    {number}
                  </span>
                  <Icon className="h-9 w-9 text-green-700" />
                </div>
                <h3 className="mt-5 text-lg font-bold">{title}</h3>
                <p className="mt-2 leading-6 text-gray-600">{description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Contact call to action */}
        <section id="contact" className="bg-green-900 px-5 py-14 text-center text-white">
          <MapPin className="mx-auto h-10 w-10 text-green-300" />
          <h2 className="mt-4 text-3xl font-extrabold">
            Let's Keep Our Community Clean
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-green-100">
            Take the first step towards responsible waste collection.
          </p>
          <a
            href="mailto:info@wastesmart.example"
            className="mt-6 inline-flex items-center rounded-lg bg-white px-6 py-3 font-bold text-green-900 hover:bg-green-100"
          >
            Contact Us <ArrowRight className="ml-2" size={18} />
          </a>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-950 px-5 py-8 text-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Leaf className="h-8 w-8 text-green-400" />
            <div>
              <p className="text-xl font-extrabold">WasteSmart</p>
              <p className="text-sm text-gray-400">
                Cleaner Communities, Greener Tomorrow
              </p>
            </div>
          </div>
          <p className="text-sm text-gray-400">
            <MapPin className="mr-1 inline h-4 w-4" />
            Mombasa, Kenya
          </p>
          <p className="text-sm text-gray-400">
            © {new Date().getFullYear()} WasteSmart. Demo project.
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;