import React, { useState, useEffect } from "react";
import { useToast } from "../contexts/ToastContext";
import apiClient from "../apiClient";

// TypeScript interfaces based on actual API response
interface PledgePaymentItem {
  payment_id: number;
  pledge_id: number;
  payment_date: string;
  payment_type: string;
  amount: number;
  interest_amount: number;
  principal_amount: number;
  penalty_amount: number;
  discount_amount: number;
  payment_method: string;
  bank_reference: string | null;
  remarks: string | null;
  receipt_no: string;
  balance_amount: number;
  created_at: string;
  created_by: number;
  company_id: number;
  pledge_no: string;
  customer_name: string;
  created_by_username: string;
}

interface PaymentFilters {
  pledge_id?: string;
  payment_type?: string;
  payment_method?: string;
  from_date?: string;
  to_date?: string;
  skip: number;
  limit: number;
}

interface LoadingState {
  payments: boolean;
  modal: boolean;
}

const PledgePaymentList: React.FC = () => {
  // State management
  const [payments, setPayments] = useState<PledgePaymentItem[]>([]);
  const [totalPayments, setTotalPayments] = useState(0);
  const [selectedPayment, setSelectedPayment] =
    useState<PledgePaymentItem | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState<"view" | "edit">("view");

  // Filter states
  const [filters, setFilters] = useState<PaymentFilters>({
    skip: 0,
    limit: 10,
  });

  // Loading states
  const [loading, setLoading] = useState<LoadingState>({
    payments: false,
    modal: false,
  });

  const { showToast } = useToast();

  // Payment type options based on actual API values
  const paymentTypeOptions = [
    { value: "", label: "All Payment Types" },
    { value: "interest", label: "Interest Payment" },
    { value: "partial_principal", label: "Partial Principal" },
    { value: "full_payment", label: "Full Close" },
  ];

  // Payment method options
  const paymentMethodOptions = [
    { value: "", label: "All Payment Methods" },
    { value: "cash", label: "Cash" },
    { value: "bank", label: "Bank Transfer" },
    { value: "online", label: "Online Payment" },
  ];

  // Fetch payments from API
  const fetchPayments = async (resetPagination = false) => {
    setLoading((prev) => ({ ...prev, payments: true }));

    try {
      const queryFilters = resetPagination ? { ...filters, skip: 0 } : filters;

      // Build query string
      const queryParams = new URLSearchParams();
      Object.entries(queryFilters).forEach(([key, value]) => {
        if (value !== undefined && value !== "") {
          queryParams.append(key, value.toString());
        }
      });

      const response = await apiClient(
        `/pledge-payments/?${queryParams.toString()}`
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch payments: ${response.statusText}`);
      }

      // API returns direct array of payments, not wrapped in an object
      const payments: PledgePaymentItem[] = await response.json();

      setPayments(payments);
      setTotalPayments(payments.length); // For now, use array length as total

      if (resetPagination) {
        setFilters((prev) => ({ ...prev, skip: 0 }));
      }

      console.log("Payments fetched successfully:", payments);
    } catch (error) {
      console.error("Error fetching payments:", error);
      showToast("Failed to load payments", "error");
      setPayments([]);
      setTotalPayments(0);
    } finally {
      setLoading((prev) => ({ ...prev, payments: false }));
    }
  };

  // Handle filter changes
  const handleFilterChange = (
    key: keyof PaymentFilters,
    value: string | number
  ) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  // Handle search/apply filters
  const handleSearch = () => {
    fetchPayments(true); // Reset to first page when applying filters
  };

  // Handle clear filters
  const handleClearFilters = () => {
    setFilters({
      skip: 0,
      limit: 10,
    });
    setTimeout(() => fetchPayments(true), 100); // Small delay to ensure state update
  };

  // Handle pagination
  const handlePageChange = (newSkip: number) => {
    setFilters((prev) => ({ ...prev, skip: newSkip }));
  };

  // Handle view payment details
  const handleViewPayment = async (payment: PledgePaymentItem) => {
    setLoading((prev) => ({ ...prev, modal: true }));
    try {
      // Fetch full payment details if needed
      const response = await apiClient(
        `/pledge-payments/${payment.payment_id}`
      );
      if (response.ok) {
        const fullPaymentData = await response.json();
        setSelectedPayment(fullPaymentData);
      } else {
        setSelectedPayment(payment);
      }
      setModalType("view");
      setShowModal(true);
    } catch (error) {
      console.error("Error fetching payment details:", error);
      setSelectedPayment(payment);
      setModalType("view");
      setShowModal(true);
    } finally {
      setLoading((prev) => ({ ...prev, modal: false }));
    }
  };

  // Handle edit payment
  const handleEditPayment = (payment: PledgePaymentItem) => {
    setSelectedPayment(payment);
    setModalType("edit");
    setShowModal(true);
    // TODO: Implement edit functionality - integrate with existing payment form
    showToast("Edit functionality to be implemented", "info");
  };

  // Format currency
  const formatCurrency = (amount: number): string => {
    return `₹${amount.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  // Format date
  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "2-digit",
    });
  };

  // Calculate pagination info - Note: API returns direct array, so total is estimated
  const totalPages = Math.ceil(totalPayments / filters.limit);
  const currentPage = Math.floor(filters.skip / filters.limit) + 1;
  const startRecord = filters.skip + 1;
  const endRecord = Math.min(
    filters.skip + filters.limit,
    filters.skip + payments.length
  );

  // Update total payments to be more accurate - if we get less than limit, we're on the last page
  const adjustedTotal =
    payments.length < filters.limit && filters.skip > 0
      ? filters.skip + payments.length
      : Math.max(totalPayments, filters.skip + payments.length);

  // Load payments on component mount and filter changes
  useEffect(() => {
    fetchPayments();
  }, [filters.skip, filters.limit]); // Only refetch when pagination changes

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-navy-900 dark:to-navy-800 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="bg-white dark:bg-navy-700 rounded-xl shadow-lg mb-6 p-6">
          <div className="flex items-center">
            <div className="flex items-center justify-center w-12 h-12 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-xl mr-4">
              <svg
                className="w-6 h-6 text-white"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-navy-700 dark:text-white">
                Pledge Payment List
              </h1>
              <p className="text-gray-600 dark:text-gray-400">
                View and manage all pledge payments
              </p>
            </div>
          </div>
        </div>

        {/* Filters Section */}
        <div className="bg-white dark:bg-navy-700 rounded-xl shadow-lg mb-6 p-6">
          <h2 className="text-lg font-semibold text-navy-700 dark:text-white mb-4 flex items-center">
            <svg
              className="w-5 h-5 mr-2"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M3 3a1 1 0 011-1h12a1 1 0 011 1v3a1 1 0 01-.293.707L12 11.414V15a1 1 0 01-.293.707l-2 2A1 1 0 018 17v-5.586L3.293 6.707A1 1 0 013 6V3z"
                clipRule="evenodd"
              />
            </svg>
            Filters
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            {/* Date Range */}
            <div>
              <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                From Date
              </label>
              <input
                type="date"
                value={filters.from_date || ""}
                onChange={(e) =>
                  handleFilterChange("from_date", e.target.value)
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-navy-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                To Date
              </label>
              <input
                type="date"
                value={filters.to_date || ""}
                onChange={(e) => handleFilterChange("to_date", e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-navy-800 dark:text-white"
              />
            </div>

            {/* Payment Type */}
            <div>
              <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                Payment Type
              </label>
              <select
                value={filters.payment_type || ""}
                onChange={(e) =>
                  handleFilterChange("payment_type", e.target.value)
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-navy-800 dark:text-white"
              >
                {paymentTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Payment Method */}
            <div>
              <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                Payment Method
              </label>
              <select
                value={filters.payment_method || ""}
                onChange={(e) =>
                  handleFilterChange("payment_method", e.target.value)
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-navy-800 dark:text-white"
              >
                {paymentMethodOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Pledge ID */}
            <div className="lg:col-span-2">
              <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                Pledge ID
              </label>
              <input
                type="text"
                placeholder="Enter Pledge ID"
                value={filters.pledge_id || ""}
                onChange={(e) =>
                  handleFilterChange("pledge_id", e.target.value)
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-navy-800 dark:text-white"
              />
            </div>

            {/* Action Buttons */}
            <div className="lg:col-span-2 flex items-end space-x-3">
              <button
                onClick={handleSearch}
                disabled={loading.payments}
                className="flex-1 bg-gradient-to-r from-blue-500 to-indigo-600 text-white px-4 py-2 rounded-lg font-medium hover:from-blue-600 hover:to-indigo-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading.payments ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></div>
                    Searching...
                  </div>
                ) : (
                  <div className="flex items-center justify-center">
                    <svg
                      className="w-4 h-4 mr-2"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                        clipRule="evenodd"
                      />
                    </svg>
                    Search
                  </div>
                )}
              </button>

              <button
                onClick={handleClearFilters}
                disabled={loading.payments}
                className="flex-1 bg-gray-500 text-white px-4 py-2 rounded-lg font-medium hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Clear
              </button>
            </div>
          </div>
        </div>

        {/* Results Section */}
        <div className="bg-white dark:bg-navy-700 rounded-xl shadow-lg">
          {/* Results Header */}
          <div className="p-6 border-b border-gray-200 dark:border-navy-600">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-semibold text-navy-700 dark:text-white">
                  Payment Records
                </h2>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {adjustedTotal > 0
                    ? `Showing ${startRecord}-${endRecord} of ${adjustedTotal}+ payments`
                    : "No payments found"}
                </p>
              </div>

              {/* Items per page */}
              <div className="flex items-center space-x-2">
                <label className="text-sm text-gray-600 dark:text-gray-400">
                  Show:
                </label>
                <select
                  value={filters.limit}
                  onChange={(e) =>
                    handleFilterChange("limit", parseInt(e.target.value))
                  }
                  className="px-2 py-1 border border-gray-300 dark:border-navy-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-navy-800 dark:text-white text-sm"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            {loading.payments ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin w-8 h-8 border-4 border-gray-300 border-t-blue-500 rounded-full"></div>
                <span className="ml-3 text-gray-600 dark:text-gray-400">
                  Loading payments...
                </span>
              </div>
            ) : payments.length === 0 ? (
              <div className="text-center py-12">
                <svg
                  className="w-16 h-16 text-gray-400 mx-auto mb-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <h3 className="text-lg font-medium text-gray-900 dark:text-gray-300 mb-2">
                  No payments found
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Try adjusting your search filters or check back later.
                </p>
              </div>
            ) : (
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-navy-800">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Receipt No
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Payment Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Pledge No
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Customer
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Method
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Paid Amount
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Balance
                    </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-navy-700 divide-y divide-gray-200 dark:divide-navy-600">
                  {payments.map((payment) => (
                    <tr
                      key={payment.payment_id}
                      className="hover:bg-gray-50 dark:hover:bg-navy-800 transition-colors duration-200"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900 dark:text-white">
                          {payment.receipt_no}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 dark:text-white">
                          {formatDate(payment.payment_date)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-blue-600 dark:text-blue-400">
                          {payment.pledge_no}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 dark:text-white">
                          {payment.customer_name}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            payment.payment_type === "interest"
                              ? "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                              : payment.payment_type === "partial_principal"
                              ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
                              : "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                          }`}
                        >
                          {payment.payment_type === "interest"
                            ? "Interest"
                            : payment.payment_type === "partial_principal"
                            ? "Partial"
                            : "Full Close"}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            payment.payment_method === "cash"
                              ? "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"
                              : payment.payment_method === "bank"
                              ? "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"
                              : "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200"
                          }`}
                        >
                          {payment.payment_method.charAt(0).toUpperCase() +
                            payment.payment_method.slice(1)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="text-sm font-medium text-green-600 dark:text-green-400">
                          {formatCurrency(payment.amount)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="text-sm text-gray-900 dark:text-white">
                          {formatCurrency(payment.balance_amount)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center space-x-2">
                          <button
                            onClick={() => handleViewPayment(payment)}
                            disabled={loading.modal}
                            className="bg-blue-500 text-white px-3 py-1 rounded-md text-xs font-medium hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 transition-colors duration-200 disabled:opacity-50"
                          >
                            View
                          </button>
                          <button
                            onClick={() => handleEditPayment(payment)}
                            className="bg-yellow-500 text-white px-3 py-1 rounded-md text-xs font-medium hover:bg-yellow-600 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-1 transition-colors duration-200"
                          >
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          {payments.length > 0 && (
            <div className="px-6 py-4 border-t border-gray-200 dark:border-navy-600">
              <div className="flex items-center justify-between">
                <div className="text-sm text-gray-700 dark:text-gray-300">
                  Page {currentPage}{" "}
                  {totalPages > 1
                    ? `of ${Math.ceil(adjustedTotal / filters.limit)}+`
                    : ""}
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() =>
                      handlePageChange(
                        Math.max(0, filters.skip - filters.limit)
                      )
                    }
                    disabled={filters.skip === 0 || loading.payments}
                    className="px-3 py-1 border border-gray-300 dark:border-navy-600 rounded text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-navy-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                  >
                    Previous
                  </button>

                  <span className="text-sm text-gray-700 dark:text-gray-300">
                    {startRecord}-{endRecord} of {adjustedTotal}+
                  </span>

                  <button
                    onClick={() =>
                      handlePageChange(filters.skip + filters.limit)
                    }
                    disabled={
                      payments.length < filters.limit || loading.payments
                    }
                    className="px-3 py-1 border border-gray-300 dark:border-navy-600 rounded text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-navy-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal for View/Edit Payment Details */}
        {showModal && selectedPayment && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white dark:bg-navy-700 rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              {/* Modal Header */}
              <div className="p-6 border-b border-gray-200 dark:border-navy-600">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-navy-700 dark:text-white">
                    {modalType === "view" ? "Payment Details" : "Edit Payment"}
                  </h2>
                  <button
                    onClick={() => setShowModal(false)}
                    className="text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
                  >
                    <svg
                      className="w-6 h-6"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-6">
                {modalType === "view" ? (
                  /* VIEW MODE - Display all payment details */
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h3 className="text-lg font-semibold text-navy-700 dark:text-white mb-4">
                        Payment Information
                      </h3>
                      <div className="space-y-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                            Receipt No
                          </label>
                          <p className="text-sm text-gray-900 dark:text-white">
                            {selectedPayment.receipt_no}
                          </p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                            Payment Date
                          </label>
                          <p className="text-sm text-gray-900 dark:text-white">
                            {formatDate(selectedPayment.payment_date)}
                          </p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                            Payment Type
                          </label>
                          <p className="text-sm text-gray-900 dark:text-white">
                            {selectedPayment.payment_type}
                          </p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                            Payment Method
                          </label>
                          <p className="text-sm text-gray-900 dark:text-white">
                            {selectedPayment.payment_method}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold text-navy-700 dark:text-white mb-4">
                        Pledge & Customer
                      </h3>
                      <div className="space-y-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                            Pledge No
                          </label>
                          <p className="text-sm text-gray-900 dark:text-white">
                            {selectedPayment.pledge_no}
                          </p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                            Customer Name
                          </label>
                          <p className="text-sm text-gray-900 dark:text-white">
                            {selectedPayment.customer_name}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold text-navy-700 dark:text-white mb-4">
                        Amount Details
                      </h3>
                      <div className="space-y-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                            Total Paid Amount
                          </label>
                          <p className="text-sm font-bold text-green-600 dark:text-green-400">
                            {formatCurrency(selectedPayment.amount)}
                          </p>
                        </div>
                        {selectedPayment.interest_amount && (
                          <div>
                            <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                              Interest Amount
                            </label>
                            <p className="text-sm text-gray-900 dark:text-white">
                              {formatCurrency(selectedPayment.interest_amount)}
                            </p>
                          </div>
                        )}
                        {selectedPayment.principal_amount && (
                          <div>
                            <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                              Principal Amount
                            </label>
                            <p className="text-sm text-gray-900 dark:text-white">
                              {formatCurrency(selectedPayment.principal_amount)}
                            </p>
                          </div>
                        )}
                        {selectedPayment.penalty_amount && (
                          <div>
                            <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                              Penalty Amount
                            </label>
                            <p className="text-sm text-red-600 dark:text-red-400">
                              {formatCurrency(selectedPayment.penalty_amount)}
                            </p>
                          </div>
                        )}
                        {selectedPayment.discount_amount && (
                          <div>
                            <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                              Discount Amount
                            </label>
                            <p className="text-sm text-blue-600 dark:text-blue-400">
                              -{formatCurrency(selectedPayment.discount_amount)}
                            </p>
                          </div>
                        )}
                        <div>
                          <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                            Remaining Balance
                          </label>
                          <p className="text-sm text-gray-900 dark:text-white">
                            {formatCurrency(selectedPayment.balance_amount)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold text-navy-700 dark:text-white mb-4">
                        Additional Info
                      </h3>
                      <div className="space-y-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                            Created At
                          </label>
                          <p className="text-sm text-gray-900 dark:text-white">
                            {formatDate(selectedPayment.created_at)}
                          </p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                            Created By
                          </label>
                          <p className="text-sm text-gray-900 dark:text-white">
                            {selectedPayment.created_by_username}
                          </p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                            Bank Reference
                          </label>
                          <p className="text-sm text-gray-900 dark:text-white">
                            {selectedPayment.bank_reference || "N/A"}
                          </p>
                        </div>
                        {selectedPayment.remarks && (
                          <div>
                            <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
                              Remarks
                            </label>
                            <p className="text-sm text-gray-900 dark:text-white">
                              {selectedPayment.remarks}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* EDIT MODE - Form for editing payment */
                  <div>
                    <p className="text-center text-gray-600 dark:text-gray-400 py-8">
                      Edit payment functionality will be integrated with your
                      existing payment form component.
                      <br />
                      This can redirect to the PledgePayment page with
                      pre-filled data.
                    </p>
                    {/* TODO: Integrate with existing PledgePayment component for editing */}
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-6 border-t border-gray-200 dark:border-navy-600 flex justify-end space-x-3">
                <button
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-navy-600 rounded-lg hover:bg-gray-50 dark:hover:bg-navy-800 transition-colors duration-200"
                >
                  Close
                </button>
                {modalType === "edit" && (
                  <button className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200">
                    Save Changes
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PledgePaymentList;
