import { useState, useEffect } from "react";
import { X } from "lucide-react";
import type { City, State, Country } from "@/types/geography.types";
import SearchableSelect from "@/components/ui/SearchableSelect";

interface EditCityModalProps {
  isOpen: boolean;
  onClose: () => void;
  city: City | null;
  onSubmit: (city: City) => void;
  states: State[];
  countries: Country[];
}

export default function EditCityModal({
  isOpen,
  onClose,
  city,
  onSubmit,
  states,
  countries,
}: EditCityModalProps) {
  const [formData, setFormData] = useState<City | null>(null);

  useEffect(() => {
    if (city) {
      setFormData(city);
    }
  }, [city]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData) {
      onSubmit(formData);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    if (formData) {
      setFormData({
        ...formData,
        [e.target.name]: e.target.value,
      });
    }
  };

  if (!isOpen || !formData) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Edit City</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              City Name
            </label>
            <input
              type="text"
              name="cityName"
              value={formData.cityName}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              required
            />
          </div>

          <label className="block text-sm font-medium text-gray-700">Country
            <div className="mt-1">
              <SearchableSelect
                value={formData.countryId}
                options={countries.filter((country) => !country.deletedAt).map((country) => ({ value: country.id, label: country.name }))}
                onChange={(countryId) => {
                  const country = countries.find((row) => row.id === countryId);
                  setFormData((current) => current ? { ...current, countryId, country: country?.name || "", stateId: "", state: "" } : current);
                }}
                placeholder="Search and select a country"
              />
            </div>
          </label>

          <label className="block text-sm font-medium text-gray-700">State/Province
            <div className="mt-1">
              <SearchableSelect
                value={formData.stateId}
                options={states.filter((state) => !state.deletedAt && state.countryId === formData.countryId).map((state) => ({ value: state.id, label: state.name }))}
                onChange={(stateId) => {
                  const state = states.find((row) => row.id === stateId);
                  setFormData((current) => current ? { ...current, stateId, state: state?.name || "" } : current);
                }}
                placeholder={formData.countryId ? "Search and select a state" : "Select a country first"}
                disabled={!formData.countryId}
              />
            </div>
          </label>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <input
              type="text"
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              required
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
