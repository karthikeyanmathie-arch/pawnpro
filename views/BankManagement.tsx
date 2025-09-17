import React, { useState, useEffect } from "react";
import { useToast } from "../contexts/ToastContext";
import { CloseIcon, EditIcon, DeleteIcon } from "../constants/icons";
import {
  fetchBanks,
  createBank,
  updateBank,
  deleteBank,
  activateBank,
} from "../apiClient";

// Types
interface Bank {
  id: number;
  bank_name: string;
  branch_name: string;
  account_name: string;
  status: "active" | "inactive";
  created_at: string;
}

// Loading and Error state types
interface LoadingState {
  list: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
  toggle: boolean;
}

interface ErrorState {
  list: string | null;
  form: { [key: string]: string };
  action: string | null;
}

// Bank Form Modal Component
interface BankFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (bankData: Partial<Bank>) => void;
  bank: Bank | null;
  isLoading: boolean;
  externalErrors: { [key: string]: string };
}

const BankFormModal: React.FC<BankFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  bank,
  isLoading,
  externalErrors,
}) => {
  const [formData, setFormData] = useState<Partial<Bank>>({
    bank_name: "",
    branch_name: "",
    account_name: "",
    status: "active",
  });
  const [localErrors, setLocalErrors] = useState<{ [key: string]: string }>({});

  // Combine local validation errors with external API errors
  const errors = { ...localErrors, ...externalErrors };

  React.useEffect(() => {
    if (isOpen) {
      setFormData(
        bank || {
          bank_name: "",
          branch_name: "",
          account_name: "",
          status: "active",
        }
      );
      setLocalErrors({});
    }
  }, [isOpen, bank]);

  // Clear local error when user starts typing
  React.useEffect(() => {
    if (Object.keys(externalErrors).length > 0) {
      setLocalErrors({});
    }
  }, [externalErrors]);

  const validate = () => {
    const newErrors: { [key: string]: string } = {};

    if (!formData.bank_name?.trim()) {
      newErrors.bank_name = "Bank name is required";
    }
    if (!formData.branch_name?.trim()) {
      newErrors.branch_name = "Branch name is required";
    }
    if (!formData.account_name?.trim()) {
      newErrors.account_name = "Account name is required";
    }
    if (!formData.status) {
      newErrors.status = "Status is required";
    }

    setLocalErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    // Clear local error when user starts typing
    if (localErrors[name]) {
      setLocalErrors({ ...localErrors, [name]: "" });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validate()) {
      onSave(formData);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white dark:bg-navy-700 rounded-xl shadow-xl w-full max-w-md mx-4">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-navy-600">
          <h2 className="text-xl font-semibold text-navy-700 dark:text-white">
            {bank ? "Edit Bank" : "Add New Bank"}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <CloseIcon className="w-6 h-6" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-1">
              Bank Name *
            </label>
            <input
              type="text"
              name="bank_name"
              value={formData.bank_name || ""}
              onChange={handleChange}
              className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-navy-800 dark:text-white ${
                errors.bank_name
                  ? "border-red-500"
                  : "border-gray-200 dark:border-navy-600"
              }`}
              placeholder="Enter bank name"
            />
            {errors.bank_name && (
              <span className="text-xs text-red-500 mt-1">
                {errors.bank_name}
              </span>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-1">
              Branch Name *
            </label>
            <input
              type="text"
              name="branch_name"
              value={formData.branch_name || ""}
              onChange={handleChange}
              className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-navy-800 dark:text-white ${
                errors.branch_name
                  ? "border-red-500"
                  : "border-gray-200 dark:border-navy-600"
              }`}
              placeholder="Enter branch name"
            />
            {errors.branch_name && (
              <span className="text-xs text-red-500 mt-1">
                {errors.branch_name}
              </span>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-1">
              Account Name *
            </label>
            <input
              type="text"
              name="account_name"
              value={formData.account_name || ""}
              onChange={handleChange}
              className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-navy-800 dark:text-white ${
                errors.account_name
                  ? "border-red-500"
                  : "border-gray-200 dark:border-navy-600"
              }`}
              placeholder="Enter account name"
            />
            {errors.account_name && (
              <span className="text-xs text-red-500 mt-1">
                {errors.account_name}
              </span>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-1">
              Status *
            </label>
            <select
              name="status"
              value={formData.status || "active"}
              onChange={handleChange}
              className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-navy-800 dark:text-white ${
                errors.status
                  ? "border-red-500"
                  : "border-gray-200 dark:border-navy-600"
              }`}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            {errors.status && (
              <span className="text-xs text-red-500 mt-1">{errors.status}</span>
            )}
          </div>

          {/* Modal Actions */}
          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 text-gray-700 bg-gray-200 rounded-xl hover:bg-gray-300 dark:bg-navy-600 dark:text-gray-200 dark:hover:bg-navy-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2 text-white bg-brand-500 rounded-xl hover:bg-brand-600 font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
            >
              {isLoading && (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              )}
              <span>
                {isLoading
                  ? bank
                    ? "Updating..."
                    : "Creating..."
                  : bank
                  ? "Update Bank"
                  : "Add Bank"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Bank List Table Component
interface BankListProps {
  banks: Bank[];
  onEdit: (bank: Bank) => void;
  onDelete: (id: number) => void;
  onToggleStatus: (id: number) => void;
  loading: LoadingState;
  error: string | null;
}

const BankList: React.FC<BankListProps> = ({
  banks,
  onEdit,
  onDelete,
  onToggleStatus,
  loading,
  error,
}) => {
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-IN");
  };

  // Show loading spinner while fetching data
  if (loading.list) {
    return (
      <div className="bg-white dark:bg-navy-700 rounded-xl shadow-lg p-8">
        <div className="flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-500"></div>
          <span className="ml-3 text-gray-600 dark:text-gray-300">
            Loading banks...
          </span>
        </div>
      </div>
    );
  }

  // Show error message if failed to load
  if (error) {
    return (
      <div className="bg-white dark:bg-navy-700 rounded-xl shadow-lg p-8">
        <div className="text-center text-red-500">
          <p className="text-lg font-semibold">Error Loading Banks</p>
          <p className="text-sm mt-2">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-navy-700 rounded-xl shadow-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-gray-50 dark:bg-navy-800 border-b border-gray-200 dark:border-navy-600">
            <tr>
              <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                Bank Name
              </th>
              <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                Branch Name
              </th>
              <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                Account Name
              </th>
              <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                Status
              </th>
              <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                Created At
              </th>
              <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300 text-center">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-navy-600">
            {banks.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="p-8 text-center text-gray-500 dark:text-gray-400"
                >
                  No banks found. Click "Add New Bank" to get started.
                </td>
              </tr>
            ) : (
              banks.map((bank, index) => (
                <tr
                  key={bank.id}
                  className={`hover:bg-gray-50 dark:hover:bg-navy-800 transition-colors ${
                    index % 2 === 0
                      ? "bg-white dark:bg-navy-700"
                      : "bg-gray-50 dark:bg-navy-750"
                  }`}
                >
                  <td className="p-4">
                    <span className="font-medium text-navy-700 dark:text-white">
                      {bank.bank_name}
                    </span>
                  </td>
                  <td className="p-4 text-gray-600 dark:text-gray-300">
                    {bank.branch_name}
                  </td>
                  <td className="p-4 text-gray-600 dark:text-gray-300">
                    {bank.account_name}
                  </td>
                  <td className="p-4">
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                        bank.status === "active"
                          ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                          : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                      }`}
                    >
                      {bank.status.charAt(0).toUpperCase() +
                        bank.status.slice(1)}
                    </span>
                  </td>
                  <td className="p-4 text-gray-600 dark:text-gray-300">
                    {formatDate(bank.created_at)}
                  </td>
                  <td className="p-4">
                    <div className="flex justify-center items-center space-x-2">
                      <button
                        onClick={() => onEdit(bank)}
                        disabled={
                          loading.update || loading.delete || loading.toggle
                        }
                        className="p-2 rounded-full text-blue-600 hover:bg-blue-100 dark:hover:bg-navy-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Edit Bank"
                      >
                        <EditIcon className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => onDelete(bank.id)}
                        disabled={loading.delete || loading.toggle}
                        className="p-2 rounded-full text-red-600 hover:bg-red-100 dark:hover:bg-navy-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                        title="Delete Bank"
                      >
                        {loading.delete ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-600"></div>
                        ) : (
                          <DeleteIcon className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        onClick={() => onToggleStatus(bank.id)}
                        disabled={loading.toggle || loading.delete}
                        className={`px-3 py-1 rounded text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1 ${
                          bank.status === "active"
                            ? "bg-yellow-100 text-yellow-700 hover:bg-yellow-200 dark:bg-yellow-900 dark:text-yellow-200"
                            : "bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900 dark:text-green-200"
                        }`}
                        title={
                          bank.status === "active" ? "Deactivate" : "Activate"
                        }
                      >
                        {loading.toggle && (
                          <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-current"></div>
                        )}
                        <span>
                          {loading.toggle
                            ? "..."
                            : bank.status === "active"
                            ? "Deactivate"
                            : "Activate"}
                        </span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// Main Bank Management Page Component
const BankManagement: React.FC = () => {
  // State management
  const [banks, setBanks] = useState<Bank[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedBank, setSelectedBank] = useState<Bank | null>(null);

  // Loading states
  const [loading, setLoading] = useState<LoadingState>({
    list: false,
    create: false,
    update: false,
    delete: false,
    toggle: false,
  });

  // Error states
  const [errors, setErrors] = useState<ErrorState>({
    list: null,
    form: {},
    action: null,
  });

  const toast = useToast();

  // Fetch banks from API on component mount
  useEffect(() => {
    loadBanks();
  }, []);

  const loadBanks = async () => {
    try {
      setLoading((prev) => ({ ...prev, list: true }));
      setErrors((prev) => ({ ...prev, list: null }));

      const response = await fetchBanks();

      // Assuming API returns { data: Bank[] } format
      // Adjust according to your actual API response structure
      setBanks(response.data || response);
    } catch (error: any) {
      console.error("Failed to load banks:", error);
      setErrors((prev) => ({ ...prev, list: "Failed to load banks" }));
      toast.addToast("error", {
        title: "Error!",
        message: "Failed to load banks. Please try again.",
      });
    } finally {
      setLoading((prev) => ({ ...prev, list: false }));
    }
  };

  // Add or update bank using API
  const handleSaveBank = async (bankData: Partial<Bank>) => {
    try {
      const loadingKey = selectedBank ? "update" : "create";
      setLoading((prev) => ({ ...prev, [loadingKey]: true }));
      setErrors((prev) => ({ ...prev, form: {}, action: null }));

      if (selectedBank) {
        // Update existing bank via API
        await updateBank(selectedBank.id, {
          bank_name: bankData.bank_name!,
          branch_name: bankData.branch_name!,
          account_name: bankData.account_name!,
          status: bankData.status!,
        });

        toast.addToast("success", {
          title: "Success!",
          message: "Bank updated successfully.",
        });
      } else {
        // Create new bank via API
        await createBank({
          bank_name: bankData.bank_name!,
          branch_name: bankData.branch_name!,
          account_name: bankData.account_name!,
          status: bankData.status!,
        });

        toast.addToast("success", {
          title: "Success!",
          message: "Bank created successfully.",
        });
      }

      // Reload banks after successful operation
      await loadBanks();
      setIsModalOpen(false);
      setSelectedBank(null);
    } catch (error: any) {
      console.error("Bank save error:", error);

      // Handle validation errors (422)
      if (error.message) {
        try {
          const errorData = JSON.parse(error.message);
          if (errorData.type === "validation" && errorData.details) {
            // Handle field-level validation errors
            const formErrors: { [key: string]: string } = {};
            if (errorData.details.detail) {
              // If detail is a string, show it as general error
              if (typeof errorData.details.detail === "string") {
                toast.addToast("error", {
                  title: "Validation Error",
                  message: errorData.details.detail,
                });
              }
              // If detail contains field-specific errors
              else if (Array.isArray(errorData.details.detail)) {
                errorData.details.detail.forEach((err: any) => {
                  if (err.loc && err.msg) {
                    const field = err.loc[err.loc.length - 1];
                    formErrors[field] = err.msg;
                  }
                });
                setErrors((prev) => ({ ...prev, form: formErrors }));
              }
            }
            return; // Don't close modal on validation errors
          }
        } catch (parseError) {
          // If error parsing fails, treat as general error
        }
      }

      // Handle network/general errors
      toast.addToast("error", {
        title: "Error!",
        message: selectedBank
          ? "Failed to update bank. Please try again."
          : "Failed to create bank. Please try again.",
      });
    } finally {
      const loadingKey = selectedBank ? "update" : "create";
      setLoading((prev) => ({ ...prev, [loadingKey]: false }));
    }
  };

  // Delete bank via API
  const handleDeleteBank = async (id: number) => {
    try {
      setLoading((prev) => ({ ...prev, delete: true }));
      setErrors((prev) => ({ ...prev, action: null }));

      const bankToDelete = banks.find((bank) => bank.id === id);
      await deleteBank(id);

      toast.addToast("success", {
        title: "Deleted!",
        message: `${bankToDelete?.bank_name} has been deleted.`,
      });

      // Reload banks after successful deletion
      await loadBanks();
    } catch (error: any) {
      console.error("Delete bank error:", error);
      setErrors((prev) => ({ ...prev, action: "Failed to delete bank" }));
      toast.addToast("error", {
        title: "Error!",
        message: "Failed to delete bank. Please try again.",
      });
    } finally {
      setLoading((prev) => ({ ...prev, delete: false }));
    }
  };

  // Toggle bank status via API
  const handleToggleStatus = async (id: number) => {
    try {
      setLoading((prev) => ({ ...prev, toggle: true }));
      setErrors((prev) => ({ ...prev, action: null }));

      await activateBank(id);

      const updatedBank = banks.find((bank) => bank.id === id);
      const newStatus =
        updatedBank?.status === "active" ? "inactive" : "active";

      toast.addToast("success", {
        title: "Status Updated!",
        message: `Bank status changed to ${newStatus}.`,
      });

      // Reload banks after successful status toggle
      await loadBanks();
    } catch (error: any) {
      console.error("Toggle bank status error:", error);
      setErrors((prev) => ({
        ...prev,
        action: "Failed to update bank status",
      }));
      toast.addToast("error", {
        title: "Error!",
        message: "Failed to update bank status. Please try again.",
      });
    } finally {
      setLoading((prev) => ({ ...prev, toggle: false }));
    }
  };

  // Open modal for editing
  const handleEditBank = (bank: Bank) => {
    setSelectedBank(bank);
    setIsModalOpen(true);
  };

  // Open modal for creating new bank
  const handleCreateBank = () => {
    setSelectedBank(null);
    setIsModalOpen(true);
  };

  // Close modal
  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedBank(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-700 dark:text-white">
            Bank Management
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage your bank accounts and branches
          </p>
        </div>
        <button
          onClick={handleCreateBank}
          disabled={loading.list || loading.create}
          className="px-4 py-2 bg-brand-500 text-white rounded-xl hover:bg-brand-600 font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
        >
          {loading.create && (
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
          )}
          <span>+ Add New Bank</span>
        </button>
      </div>

      {/* Bank List Table */}
      <BankList
        banks={banks}
        onEdit={handleEditBank}
        onDelete={handleDeleteBank}
        onToggleStatus={handleToggleStatus}
        loading={loading}
        error={errors.list}
      />

      {/* Bank Form Modal */}
      <BankFormModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSave={handleSaveBank}
        bank={selectedBank}
        isLoading={loading.create || loading.update}
        externalErrors={errors.form}
      />
    </div>
  );
};

export default BankManagement;
