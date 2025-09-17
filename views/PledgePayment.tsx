import React, { useState, useEffect } from "react";
import { useToast } from "../contexts/ToastContext";
import {
  fetchCustomers,
  fetchCustomerPledges,
  fetchPledgeDetails,
  fetchPledgePayments,
  submitPledgePayment,
} from "../apiClient";
import apiClient from "../apiClient";
import SearchableSelect, {
  SearchableOption,
} from "../components/SearchableSelect";
import {
  Customer,
  PledgePaymentDetails,
  PaymentFormData,
  PaymentType,
  PaymentValidationError,
  PaymentHistory,
  PaymentSummary,
  UserData,
} from "../types";

// Loading state interface
interface LoadingState {
  customers: boolean;
  pledges: boolean;
  pledgeDetails: boolean;
  paymentHistory: boolean;
  payment: boolean;
}

// Props interface
interface PledgePaymentProps {
  user: UserData;
}

const PledgePayment: React.FC<PledgePaymentProps> = ({ user }) => {
  // State management
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  );
  const [customerPledges, setCustomerPledges] = useState<
    PledgePaymentDetails[]
  >([]);
  const [selectedPledgeDetails, setSelectedPledgeDetails] =
    useState<PledgePaymentDetails | null>(null);

  // Payment history state
  const [paymentHistory, setPaymentHistory] = useState<PaymentHistory[]>([]);

  // Payment summary state
  const [paymentSummary, setPaymentSummary] = useState<PaymentSummary | null>(
    null
  );

  // Form data state
  const [formData, setFormData] = useState<PaymentFormData>({
    customer_id: null,
    pledge_id: null,
    payment_type: null,
    payment_date: new Date().toISOString().split("T")[0], // Default to current date
    amount: null,
    interest_amount: 0,
    principal_amount: 0,
    total_balance_amount: 0,
    paid_amount: null,
    penalty_amount: 0,
    discount_amount: 0,
    final_paid_amount: 0,
    payment_method: null,
    bank_reference: "",
    remarks: "",
  });

  // Loading states
  const [loading, setLoading] = useState<LoadingState>({
    customers: false,
    pledges: false,
    pledgeDetails: false,
    paymentHistory: false,
    payment: false,
  });

  // Error states
  const [errors, setErrors] = useState<PaymentValidationError>({});

  // Toast context
  const toast = useToast();

  // Payment calculation utility function
  const calculatePaymentSummary = (
    pledgeDetails: PledgePaymentDetails,
    paymentHistory: PaymentHistory[]
  ): PaymentSummary => {
    const totalLoan = pledgeDetails.total_loan_amount || 0;
    const firstMonthInterest = pledgeDetails.first_month_interest || 0;
    const pledgeStartDate = new Date(pledgeDetails.pledge_date);
    const currentDate = new Date();

    // Calculate days since pledge start
    const daysSincePledgeStart = Math.floor(
      (currentDate.getTime() - pledgeStartDate.getTime()) /
        (1000 * 60 * 60 * 24)
    );

    // Calculate total interest due based on actual days elapsed
    const calculateTotalInterestDue = (): number => {
      let totalInterestDue = 0;

      // Rule 1: First month interest is always mandatory
      totalInterestDue += firstMonthInterest;

      // Rule 2: Additional interest only applies if more than 30 days (1 full month) have passed
      if (daysSincePledgeStart <= 30) {
        // Still in first month, no additional interest
        return totalInterestDue;
      }

      // Rule 3: Calculate month-wise interest based on actual elapsed time
      // Calculate total days and convert to months + remaining days
      const totalDaysFromSecondMonth = daysSincePledgeStart - 30; // Subtract first 30 days
      const fullMonthsFromSecond = Math.floor(totalDaysFromSecondMonth / 30);
      const remainingDaysInCurrentMonth = totalDaysFromSecondMonth % 30;

      // Add interest for all full months after the first month
      totalInterestDue += fullMonthsFromSecond * firstMonthInterest;

      // Add interest for remaining days in current month
      if (remainingDaysInCurrentMonth > 0) {
        if (remainingDaysInCurrentMonth <= 15) {
          // Within 15 days = 50% interest
          totalInterestDue += firstMonthInterest * 0.5;
        } else {
          // More than 15 days = full month interest
          totalInterestDue += firstMonthInterest;
        }
      }

      return totalInterestDue;
    };

    const totalInterestDue = calculateTotalInterestDue();

    // Calculate payments from payment history
    const totalPaid = paymentHistory.reduce(
      (sum, payment) => sum + (payment.amount || 0),
      0
    );

    // Calculate interest paid from payment history (subsequent payments only)
    const subsequentInterestPaid = paymentHistory
      .filter((p) => p.payment_type === "interest")
      .reduce((sum, payment) => sum + (payment.amount || 0), 0);

    // Total interest paid includes first month interest (assumed collected at creation) + subsequent payments
    const interestPaid = firstMonthInterest + subsequentInterestPaid;

    const principalPaid = paymentHistory
      .filter(
        (p) =>
          p.payment_type === "principal" ||
          p.payment_type === "partial_principal"
      )
      .reduce((sum, payment) => sum + (payment.amount || 0), 0);

    const remainingPrincipal = totalLoan - principalPaid;
    const remainingInterest = Math.max(0, totalInterestDue - interestPaid);

    // Calculate additional interest (beyond first month)
    const additionalInterest = totalInterestDue - firstMonthInterest;
    const monthsElapsed = Math.floor(daysSincePledgeStart / 30);
    const isFirstMonthComplete = daysSincePledgeStart > 30;

    return {
      totalLoan,
      totalInterest: totalInterestDue,
      totalPaid,
      interestPaid,
      principalPaid,
      remainingPrincipal,
      remainingInterest,
      firstMonthInterest,
      subsequentInterestPaid,
      additionalInterest,
      daysSincePledgeStart,
      monthsElapsed,
      isFirstMonthComplete,
    };
  };

  // Format currency helper
  const formatCurrency = (amount: number): string => {
    return `₹${amount?.toLocaleString("en-IN") || 0}`;
  };

  // Payment type options
  const paymentTypes = [
    "interest",
    "partial_principal",
    "full_payment",
  ] as const;

  // Fetch customers on component mount
  useEffect(() => {
    loadCustomers();
  }, []);

  // Fetch pledges when customer changes
  useEffect(() => {
    if (formData.customer_id) {
      fetchCustomerPledgesData(formData.customer_id);
    } else {
      setCustomerPledges([]);
      setFormData((prev) => ({ ...prev, pledge_id: "" }));
    }
  }, [formData.customer_id]);

  // Fetch pledge details when pledge changes
  useEffect(() => {
    if (formData.pledge_id) {
      fetchPledgeDetailsData(formData.pledge_id);
      fetchPaymentHistoryData(formData.pledge_id);
    } else {
      setSelectedPledgeDetails(null);
      setPaymentHistory([]);
      setPaymentSummary(null);
    }
  }, [formData.pledge_id]);

  // Calculate payment summary when pledge details and payment history are available
  useEffect(() => {
    if (selectedPledgeDetails && paymentHistory.length >= 0) {
      const summary = calculatePaymentSummary(
        selectedPledgeDetails,
        paymentHistory
      );
      setPaymentSummary(summary);

      // Update form data with calculated values
      setFormData((prev) => ({
        ...prev,
        total_balance_amount:
          summary.remainingPrincipal + summary.remainingInterest,
      }));
    }
  }, [selectedPledgeDetails, paymentHistory]);

  // Load customers
  const loadCustomers = async () => {
    setLoading((prev) => ({ ...prev, customers: true }));
    try {
      const data = await fetchCustomers();
      setCustomers(data);
    } catch (error) {
      console.error("Error fetching customers:", error);
      toast.addToast("error", {
        title: "Error",
        message: "Failed to load customers",
      });
    } finally {
      setLoading((prev) => ({ ...prev, customers: false }));
    }
  };

  // Search customers for SearchableSelect
  const searchCustomers = async (
    query: string
  ): Promise<SearchableOption[]> => {
    if (query.length < 2) return [];
    try {
      // Try the search endpoint first
      const response = await apiClient(
        `/customers/search?name=${query}&phone=${query}`
      );
      if (response.ok) {
        const data: Customer[] = await response.json();
        return data.map((c) => ({
          value: c.id,
          label: `${c.name} - ${c.phone}`,
        }));
      }
    } catch (error) {
      console.error(
        "Search endpoint not available, falling back to local filter:",
        error
      );
    }

    // Fallback: filter existing customers locally
    const filtered = customers.filter(
      (c) =>
        c.name.toLowerCase().includes(query.toLowerCase()) ||
        c.phone.toLowerCase().includes(query.toLowerCase())
    );

    return filtered.map((c) => ({
      value: c.id,
      label: `${c.name} - ${c.phone}`,
    }));
  };

  // Handle customer selection from SearchableSelect
  const handleSelectCustomer = async (option: SearchableOption | null) => {
    if (!option) {
      setSelectedCustomer(null);
      setFormData((prev) => ({ ...prev, customer_id: null }));
      return;
    }

    try {
      const response = await apiClient(`/customers/${option.value}`);
      if (response.ok) {
        const customerData = await response.json();
        setSelectedCustomer(customerData);
        setFormData((prev) => ({ ...prev, customer_id: customerData.id }));
        handleCustomerChange(customerData.id.toString());
      }
    } catch (error) {
      console.error("Error fetching customer details:", error);
      toast.addToast("error", {
        title: "Error",
        message: "Failed to load customer details",
      });
    }
  };

  // Fetch customer pledges
  const fetchCustomerPledgesData = async (customerId: string) => {
    setLoading((prev) => ({ ...prev, pledges: true }));
    try {
      const data = await fetchCustomerPledges(parseInt(customerId));
      setCustomerPledges(data);
    } catch (error) {
      console.error("Error fetching customer pledges:", error);
      toast.addToast("error", {
        title: "Error",
        message: "Failed to load customer pledges",
      });
    } finally {
      setLoading((prev) => ({ ...prev, pledges: false }));
    }
  };

  // Fetch pledge details
  const fetchPledgeDetailsData = async (pledgeId: string) => {
    setLoading((prev) => ({ ...prev, pledgeDetails: true }));
    try {
      const data = await fetchPledgeDetails(parseInt(pledgeId));
      setSelectedPledgeDetails(data);
    } catch (error) {
      console.error("Error fetching pledge details:", error);
      toast.addToast("error", {
        title: "Error",
        message: "Failed to load pledge details",
      });
    } finally {
      setLoading((prev) => ({ ...prev, pledgeDetails: false }));
    }
  };

  // Fetch payment history
  const fetchPaymentHistoryData = async (pledgeId: string) => {
    setLoading((prev) => ({ ...prev, paymentHistory: true }));
    try {
      const data = await fetchPledgePayments(parseInt(pledgeId));
      setPaymentHistory(data);
    } catch (error) {
      console.error("Error fetching payment history:", error);
      toast.addToast("error", {
        title: "Error",
        message: "Failed to load payment history",
      });
    } finally {
      setLoading((prev) => ({ ...prev, paymentHistory: false }));
    }
  };

  // Handle customer change
  const handleCustomerChange = (customerId: string) => {
    const customerIdNum = customerId ? parseInt(customerId) : null;
    setFormData((prev) => ({
      ...prev,
      customer_id: customerIdNum,
      pledge_id: null,
      paid_amount: null,
      total_balance_amount: 0,
    }));
    setErrors((prev) => ({ ...prev, customer_id: "", pledge_id: "" }));
  };

  // Handle pledge change
  const handlePledgeChange = (pledgeId: string) => {
    const pledgeIdNum = pledgeId ? parseInt(pledgeId) : null;
    setFormData((prev) => ({ ...prev, pledge_id: pledgeIdNum }));
    setErrors((prev) => ({ ...prev, pledge_id: "" }));
  };

  // Handle payment type change
  const handlePaymentTypeChange = (paymentType: string) => {
    const newFormData = {
      ...formData,
      payment_type: paymentType as PaymentType,
      interest_amount: 0,
      principal_amount: 0,
    };

    // Auto-calculate paid amount and interest/principal split for different payment types
    if (paymentSummary) {
      if (paymentType === "interest") {
        // Interest payment - set interest amount equal to paid amount
        newFormData.interest_amount = formData.paid_amount || 0;
        newFormData.principal_amount = 0;
      } else if (paymentType === "partial_principal") {
        // Partial principal payment - set principal amount equal to paid amount
        newFormData.interest_amount = 0;
        newFormData.principal_amount = formData.paid_amount || 0;
      } else if (paymentType === "full_payment") {
        // Full payment - set both interest and principal amounts
        newFormData.paid_amount =
          paymentSummary.remainingPrincipal + paymentSummary.remainingInterest;
        newFormData.interest_amount = paymentSummary.remainingInterest;
        newFormData.principal_amount = paymentSummary.remainingPrincipal;
        newFormData.final_paid_amount =
          paymentSummary.remainingPrincipal +
          paymentSummary.remainingInterest +
          newFormData.penalty_amount -
          newFormData.discount_amount;
      }
    }

    setFormData(newFormData);
    setErrors((prev) => ({ ...prev, payment_type: "" }));
  };

  // Handle paid amount change
  const handlePaidAmountChange = (value: string) => {
    const amount = value ? parseFloat(value) : null;
    const newFormData = {
      ...formData,
      paid_amount: amount,
      final_paid_amount:
        (amount || 0) + formData.penalty_amount - formData.discount_amount,
    };

    // Update interest/principal amounts based on payment type
    if (formData.payment_type === "interest") {
      newFormData.interest_amount = amount || 0;
      newFormData.principal_amount = 0;
    } else if (formData.payment_type === "partial_principal") {
      newFormData.interest_amount = 0;
      newFormData.principal_amount = amount || 0;
    }
    // For full_payment, these are already set in handlePaymentTypeChange

    setFormData(newFormData);
    setErrors((prev) => ({ ...prev, paid_amount: "" }));
  };

  // Handle penalty amount change
  const handlePenaltyChange = (value: string) => {
    const penalty = value ? parseFloat(value) : 0;
    setFormData((prev) => ({
      ...prev,
      penalty_amount: penalty,
      final_paid_amount:
        (prev.paid_amount || 0) + penalty - prev.discount_amount,
    }));
  };

  // Handle discount amount change
  const handleDiscountChange = (value: string) => {
    const discount = value ? parseFloat(value) : 0;
    setFormData((prev) => ({
      ...prev,
      discount_amount: discount,
      final_paid_amount:
        (prev.paid_amount || 0) + prev.penalty_amount - discount,
    }));
  };

  // Handle input change
  const handleInputChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  // Validate form
  const validateForm = (): boolean => {
    const newErrors: PaymentValidationError = {};

    // Required field validations
    if (!formData.customer_id) {
      newErrors.customer_id = "Please select a customer";
    }

    if (!formData.pledge_id) {
      newErrors.pledge_id = "Please select a pledge";
    }

    if (!formData.payment_type) {
      newErrors.payment_type = "Please select a payment type";
    }

    if (!formData.payment_date) {
      newErrors.payment_date = "Please select a payment date";
    }

    if (!formData.payment_method) {
      newErrors.payment_method = "Please select a payment method";
    }

    if (!formData.paid_amount || formData.paid_amount <= 0) {
      newErrors.paid_amount = "Please enter a valid payment amount";
    }

    // Bank reference validation for non-cash payments
    if (
      formData.payment_method &&
      formData.payment_method !== "cash" &&
      !formData.bank_reference.trim()
    ) {
      newErrors.bank_reference =
        "Bank reference is required for non-cash payments";
    }

    // Payment type specific validations
    if (formData.payment_type === "interest" && paymentSummary) {
      if ((formData.paid_amount || 0) > paymentSummary.remainingInterest) {
        newErrors.paid_amount = `Interest payment cannot exceed ₹${paymentSummary.remainingInterest.toLocaleString(
          "en-IN"
        )}`;
      }
    }

    if (formData.payment_type === "partial_principal" && paymentSummary) {
      if (paymentSummary.remainingInterest > 0) {
        newErrors.general =
          "Please clear all interest payments before making principal payments";
      } else if (
        (formData.paid_amount || 0) > paymentSummary.remainingPrincipal
      ) {
        newErrors.paid_amount = `Principal payment cannot exceed ₹${paymentSummary.remainingPrincipal.toLocaleString(
          "en-IN"
        )}`;
      }
    }

    // Full close payment validation
    if (formData.payment_type === "full_payment" && paymentSummary) {
      const expectedAmount =
        paymentSummary.remainingPrincipal + paymentSummary.remainingInterest;
      if (formData.final_paid_amount !== expectedAmount) {
        newErrors.paid_amount = `Full close amount must equal ₹${expectedAmount.toLocaleString(
          "en-IN"
        )}`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.addToast("error", {
        title: "Validation Error",
        message: "Please fix the errors before submitting",
      });
      return;
    }

    setLoading((prev) => ({ ...prev, payment: true }));

    try {
      // NEW API CALL: POST /pledge-payments/ with proper request body structure
      const response = await apiClient("/pledge-payments/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          pledge_id: formData.pledge_id!,
          payment_date: formData.payment_date,
          payment_type: formData.payment_type!,
          amount:
            formData.payment_type === "full_payment"
              ? formData.final_paid_amount
              : formData.paid_amount!,
          interest_amount: formData.interest_amount,
          principal_amount: formData.principal_amount,
          penalty_amount: formData.penalty_amount,
          discount_amount: formData.discount_amount,
          payment_method: formData.payment_method!,
          bank_reference: formData.bank_reference || null,
          remarks: formData.remarks || null,
        }),
      });

      if (!response.ok) {
        // Handle validation errors (422)
        if (response.status === 422) {
          const errorData = await response.json();
          if (errorData.detail && Array.isArray(errorData.detail)) {
            const newErrors: PaymentValidationError = {};
            errorData.detail.forEach((error: any) => {
              if (error.loc && error.loc.length > 1) {
                const field = error.loc[1];
                newErrors[field as keyof PaymentValidationError] = error.msg;
              }
            });
            setErrors(newErrors);
            toast.addToast("error", {
              title: "Validation Error",
              message: "Please fix the validation errors",
            });
            return;
          }
        }
        throw new Error(`Payment submission failed: ${response.statusText}`);
      }

      // SUCCESS: Show success toast and reset form
      toast.addToast("success", {
        title: "Success",
        message: "Payment saved successfully",
      });

      // Reset form to default values
      setFormData({
        customer_id: null,
        pledge_id: null,
        payment_type: null,
        payment_date: new Date().toISOString().split("T")[0], // Reset to current date
        amount: null,
        interest_amount: 0,
        principal_amount: 0,
        total_balance_amount: 0,
        paid_amount: null,
        penalty_amount: 0,
        discount_amount: 0,
        final_paid_amount: 0,
        payment_method: null,
        bank_reference: "",
        remarks: "",
      });

      // Clear related state
      setSelectedCustomer(null);
      setCustomerPledges([]);
      setSelectedPledgeDetails(null);
      setPaymentHistory([]);
      setPaymentSummary(null);
      setErrors({});
    } catch (error) {
      console.error("Error submitting payment:", error);
      toast.addToast("error", {
        title: "Error",
        message: "Failed to submit payment",
      });
    } finally {
      setLoading((prev) => ({ ...prev, payment: false }));
    }
  };

  // Format date
  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString("en-IN");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-navy-900 dark:to-navy-800 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Page Header */}
        <div className="bg-white dark:bg-navy-700 rounded-xl shadow-lg mb-6 p-6">
          <div className="flex items-center">
            <div className="flex items-center justify-center w-12 h-12 bg-gradient-to-r from-green-500 to-emerald-600 rounded-xl mr-4">
              <svg
                className="w-6 h-6 text-white"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 6a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2v-4zm6 4a2 2 0 100-4 2 2 0 000 4z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-navy-700 dark:text-white">
                Pledge Payment
              </h1>
              <p className="text-gray-600 dark:text-gray-400">
                Process payments for pledged items
              </p>
            </div>
          </div>
        </div>

        {/* Main Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* COMPACT Customer and Pledge Selection Row */}
          <div className="bg-white dark:bg-navy-700 rounded-xl shadow-lg p-6">
            <h2 className="text-lg font-semibold text-navy-700 dark:text-white mb-4 flex items-center">
              <svg
                className="w-5 h-5 mr-2"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"
                  clipRule="evenodd"
                />
              </svg>
              Customer & Pledge Selection
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Customer Selection */}
              <div>
                <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                  Customer <span className="text-red-500">*</span>
                </label>

                <SearchableSelect
                  placeholder="Search customer by name or phone..."
                  value={
                    selectedCustomer
                      ? {
                          value: selectedCustomer.id,
                          label: `${selectedCustomer.name} - ${selectedCustomer.phone}`,
                        }
                      : null
                  }
                  onSearch={searchCustomers}
                  onChange={handleSelectCustomer}
                  disabled={loading.customers}
                />

                {errors.customer_id && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400 flex items-center">
                    <svg
                      className="w-4 h-4 mr-1"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                        clipRule="evenodd"
                      />
                    </svg>
                    {errors.customer_id}
                  </p>
                )}
              </div>

              {/* Pledge Selection */}
              <div>
                <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                  Pledge <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <select
                    value={formData.pledge_id || ""}
                    onChange={(e) => handlePledgeChange(e.target.value)}
                    disabled={loading.pledges || !formData.customer_id}
                    className={`w-full pl-10 pr-10 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-200 dark:bg-navy-800 dark:text-white ${
                      errors.pledge_id
                        ? "border-red-500 bg-red-50 dark:bg-red-900/20"
                        : formData.pledge_id
                        ? "border-green-500 bg-green-50 dark:bg-green-900/20"
                        : "border-gray-300 dark:border-navy-600 hover:border-gray-400"
                    } ${
                      loading.pledges || !formData.customer_id
                        ? "cursor-not-allowed opacity-60"
                        : ""
                    }`}
                  >
                    <option value="">
                      {loading.pledges
                        ? "🔄 Loading pledges..."
                        : !formData.customer_id
                        ? "Select customer first..."
                        : "Select pledge..."}
                    </option>
                    {customerPledges.map((pledge) => (
                      <option key={pledge.id} value={pledge.id}>
                        📋 {pledge.pledge_no} • ₹
                        {pledge.principal_amount?.toLocaleString("en-IN") || 0}
                        {pledge.start_date &&
                          ` • ${formatDate(pledge.start_date)}`}
                      </option>
                    ))}
                  </select>

                  {/* Pledge Icon */}
                  <div className="absolute left-3 top-1/2 transform -translate-y-1/2">
                    <div
                      className={`w-4 h-4 ${
                        formData.pledge_id ? "text-green-500" : "text-gray-400"
                      }`}
                    >
                      {loading.pledges ? (
                        <div className="animate-spin w-4 h-4 border-2 border-gray-300 border-t-purple-500 rounded-full"></div>
                      ) : formData.pledge_id ? (
                        <svg fill="currentColor" viewBox="0 0 20 20">
                          <path
                            fillRule="evenodd"
                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                      ) : (
                        <svg fill="currentColor" viewBox="0 0 20 20">
                          <path
                            fillRule="evenodd"
                            d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 6a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2v-4zm6 4a2 2 0 100-4 2 2 0 000 4z"
                            clipRule="evenodd"
                          />
                        </svg>
                      )}
                    </div>
                  </div>
                </div>

                {errors.pledge_id && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400 flex items-center">
                    <svg
                      className="w-4 h-4 mr-1"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                        clipRule="evenodd"
                      />
                    </svg>
                    {errors.pledge_id}
                  </p>
                )}

                {/* Pledge Count */}
                {formData.customer_id && (
                  <div className="mt-2 text-xs text-gray-500 dark:text-gray-400 flex items-center">
                    <div className="w-1.5 h-1.5 bg-purple-500 rounded-full mr-2"></div>
                    <span>{customerPledges.length} active pledges found</span>
                  </div>
                )}
              </div>
            </div>

            {/* Selected Pledge Summary */}
            {formData.pledge_id &&
              customerPledges.length > 0 &&
              !loading.pledgeDetails && (
                <div className="mt-6 bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-navy-800 dark:to-navy-700 rounded-lg border border-purple-200 dark:border-navy-600 p-4">
                  <h3 className="font-semibold text-purple-700 dark:text-purple-300 mb-3 flex items-center">
                    <svg
                      className="w-5 h-5 mr-2"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 6a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2v-4zm6 4a2 2 0 100-4 2 2 0 000 4z"
                        clipRule="evenodd"
                      />
                    </svg>
                    Selected Pledge Overview
                  </h3>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white dark:bg-navy-800 rounded-lg p-3 text-center">
                      <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                        Pledge #
                      </div>
                      <div className="font-semibold text-purple-600 dark:text-purple-400">
                        {
                          customerPledges.find(
                            (p) => p.id === formData.pledge_id
                          )?.pledge_no
                        }
                      </div>
                    </div>
                    <div className="bg-white dark:bg-navy-800 rounded-lg p-3 text-center">
                      <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                        Amount
                      </div>
                      <div className="font-semibold text-green-600 dark:text-green-400">
                        ₹
                        {customerPledges
                          .find((p) => p.id === formData.pledge_id)
                          ?.principal_amount?.toLocaleString("en-IN") || 0}
                      </div>
                    </div>
                    <div className="bg-white dark:bg-navy-800 rounded-lg p-3 text-center">
                      <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                        Interest
                      </div>
                      <div className="font-semibold text-blue-600 dark:text-blue-400">
                        {customerPledges.find(
                          (p) => p.id === formData.pledge_id
                        )?.interest_rate || 0}
                        %/month
                      </div>
                    </div>
                    <div className="bg-white dark:bg-navy-800 rounded-lg p-3 text-center">
                      <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                        Status
                      </div>
                      <div className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                        Active
                      </div>
                    </div>
                  </div>
                </div>
              )}
          </div>

          {/* Payment Summary */}
          {paymentSummary && (
            <div className="bg-white dark:bg-navy-700 rounded-xl shadow-lg p-6">
              <h2 className="text-lg font-semibold text-navy-700 dark:text-white mb-6 flex items-center">
                <svg
                  className="w-5 h-5 mr-2"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
                Payment Summary
              </h2>

              {/* Time-based Interest Calculation Info */}
              <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-navy-800 dark:to-navy-700 rounded-lg border border-blue-200 dark:border-navy-600">
                <div className="flex items-center mb-2">
                  <svg
                    className="w-5 h-5 text-blue-600 dark:text-blue-400 mr-2"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <h3 className="font-semibold text-blue-700 dark:text-blue-300">
                    Interest Calculation Details
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600 dark:text-gray-400 mb-1">
                      Days Since Pledge Start:
                    </p>
                    <p className="font-semibold text-blue-700 dark:text-blue-300">
                      {paymentSummary.daysSincePledgeStart} days
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600 dark:text-gray-400 mb-1">
                      Months Elapsed:
                    </p>
                    <p className="font-semibold text-blue-700 dark:text-blue-300">
                      {paymentSummary.monthsElapsed} months
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600 dark:text-gray-400 mb-1">
                      First Month Status:
                    </p>
                    <p className="font-semibold text-orange-600 dark:text-orange-400">
                      {paymentSummary.isFirstMonthComplete
                        ? "Complete"
                        : "In Progress"}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      First month:{" "}
                      {formatCurrency(paymentSummary.firstMonthInterest)}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Additional:{" "}
                      {formatCurrency(paymentSummary.additionalInterest)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Payment Summary Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-white dark:bg-navy-800 rounded-lg p-4 border border-gray-200 dark:border-navy-600">
                  <p className="text-gray-600 dark:text-gray-400 text-sm mb-1">
                    Total Loan Amount
                  </p>
                  <p className="text-xl font-bold text-navy-700 dark:text-white">
                    {formatCurrency(paymentSummary.totalLoan)}
                  </p>
                </div>

                <div className="bg-white dark:bg-navy-800 rounded-lg p-4 border border-gray-200 dark:border-navy-600">
                  <p className="text-gray-600 dark:text-gray-400 text-sm mb-1">
                    Total Interest Due
                  </p>
                  <p className="text-xl font-bold text-red-600 dark:text-red-400">
                    {formatCurrency(paymentSummary.totalInterest)}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Based on {paymentSummary.daysSincePledgeStart} days
                  </p>
                </div>

                <div className="bg-white dark:bg-navy-800 rounded-lg p-4 border border-gray-200 dark:border-navy-600">
                  <p className="text-gray-600 dark:text-gray-400 text-sm mb-1">
                    Interest Paid
                  </p>
                  <p className="text-xl font-bold text-green-600 dark:text-green-400">
                    {formatCurrency(paymentSummary.interestPaid)}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Includes first month:{" "}
                    {formatCurrency(paymentSummary.firstMonthInterest)}
                  </p>
                </div>

                <div className="bg-white dark:bg-navy-800 rounded-lg p-4 border border-gray-200 dark:border-navy-600">
                  <p className="text-gray-600 dark:text-gray-400 text-sm mb-1">
                    Interest Remaining
                  </p>
                  <p className="text-xl font-bold text-orange-600 dark:text-orange-400">
                    {formatCurrency(paymentSummary.remainingInterest)}
                  </p>
                  {paymentSummary.remainingInterest > 0 && (
                    <p className="text-xs text-orange-500 dark:text-orange-400 mt-1">
                      Due for payment
                    </p>
                  )}
                </div>

                <div className="bg-white dark:bg-navy-800 rounded-lg p-4 border border-gray-200 dark:border-navy-600">
                  <p className="text-gray-600 dark:text-gray-400 text-sm mb-1">
                    Principal Paid
                  </p>
                  <p className="text-xl font-bold text-blue-600 dark:text-blue-400">
                    {formatCurrency(paymentSummary.principalPaid)}
                  </p>
                </div>

                <div className="bg-white dark:bg-navy-800 rounded-lg p-4 border border-gray-200 dark:border-navy-600">
                  <p className="text-gray-600 dark:text-gray-400 text-sm mb-1">
                    Principal Remaining
                  </p>
                  <p className="text-xl font-bold text-purple-600 dark:text-purple-400">
                    {formatCurrency(paymentSummary.remainingPrincipal)}
                  </p>
                </div>

                <div className="bg-white dark:bg-navy-800 rounded-lg p-4 border border-gray-200 dark:border-navy-600">
                  <p className="text-gray-600 dark:text-gray-400 text-sm mb-1">
                    Total Paid
                  </p>
                  <p className="text-xl font-bold text-green-600 dark:text-green-400">
                    {formatCurrency(paymentSummary.totalPaid)}
                  </p>
                </div>

                <div className="bg-gradient-to-br from-indigo-500 to-purple-600 dark:from-indigo-600 dark:to-purple-700 rounded-lg p-4 text-white">
                  <p className="text-indigo-100 text-sm mb-1">
                    Total Outstanding
                  </p>
                  <p className="text-2xl font-bold">
                    {formatCurrency(
                      paymentSummary.remainingPrincipal +
                        paymentSummary.remainingInterest
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Payment Details */}
          {selectedPledgeDetails && (
            <div className="bg-white dark:bg-navy-700 rounded-xl shadow-lg p-6">
              <h2 className="text-lg font-semibold text-navy-700 dark:text-white mb-4 flex items-center">
                <svg
                  className="w-5 h-5 mr-2"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 6a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2v-4zm6 4a2 2 0 100-4 2 2 0 000 4z" />
                </svg>
                Payment Details
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Payment Date */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                    Payment Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="payment_date"
                    value={formData.payment_date}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-navy-800 dark:text-white ${
                      errors.payment_date
                        ? "border-red-500 bg-red-50 dark:bg-red-900/20"
                        : "border-gray-300 dark:border-navy-600"
                    }`}
                  />
                  {errors.payment_date && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                      {errors.payment_date}
                    </p>
                  )}
                </div>

                {/* Payment Method */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                    Payment Method <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="payment_method"
                    value={formData.payment_method || ""}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-navy-800 dark:text-white ${
                      errors.payment_method
                        ? "border-red-500 bg-red-50 dark:bg-red-900/20"
                        : "border-gray-300 dark:border-navy-600"
                    }`}
                  >
                    <option value="">Select payment method...</option>
                    <option value="cash">💵 Cash</option>
                    <option value="bank">🏦 Bank Transfer</option>
                    <option value="online">💳 Online Payment</option>
                  </select>
                  {errors.payment_method && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                      {errors.payment_method}
                    </p>
                  )}
                </div>

                {/* Payment Type */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                    Payment Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="payment_type"
                    value={formData.payment_type || ""}
                    onChange={(e) => handlePaymentTypeChange(e.target.value)}
                    className={`w-full px-3 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-navy-800 dark:text-white ${
                      errors.payment_type
                        ? "border-red-500 bg-red-50 dark:bg-red-900/20"
                        : "border-gray-300 dark:border-navy-600"
                    }`}
                  >
                    <option value="">Select payment type...</option>
                    <option value="interest">💰 Interest Payment</option>
                    <option value="partial_principal">
                      🏦 Partial Principal
                    </option>
                    <option value="full_payment">💎 Full Close Payment</option>
                  </select>
                  {errors.payment_type && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                      {errors.payment_type}
                    </p>
                  )}

                  {/* Payment Type Hints */}
                  {formData.payment_type === "interest" && paymentSummary && (
                    <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded text-xs text-blue-600 dark:text-blue-400">
                      💡 Suggested amount:{" "}
                      {formatCurrency(paymentSummary.remainingInterest)}
                    </div>
                  )}
                  {formData.payment_type === "partial_principal" &&
                    paymentSummary && (
                      <div className="mt-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded text-xs text-yellow-600 dark:text-yellow-400">
                        ⚠️ Ensure all interest is cleared first. Max:{" "}
                        {formatCurrency(paymentSummary.remainingPrincipal)}
                      </div>
                    )}
                  {formData.payment_type === "full_payment" &&
                    paymentSummary && (
                      <div className="mt-2 p-2 bg-green-50 dark:bg-green-900/20 rounded text-xs text-green-600 dark:text-green-400">
                        ✅ Full settlement:{" "}
                        {formatCurrency(
                          paymentSummary.remainingPrincipal +
                            paymentSummary.remainingInterest
                        )}
                      </div>
                    )}
                </div>

                {/* Payment Amount */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                    Paid Amount <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.paid_amount || ""}
                    onChange={(e) => handlePaidAmountChange(e.target.value)}
                    readOnly={formData.payment_type === "full_payment"}
                    placeholder="Enter payment amount"
                    className={`w-full px-3 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-navy-800 dark:text-white ${
                      errors.paid_amount
                        ? "border-red-500 bg-red-50 dark:bg-red-900/20"
                        : "border-gray-300 dark:border-navy-600"
                    } ${
                      formData.payment_type === "full_payment"
                        ? "bg-gray-50 dark:bg-navy-600"
                        : ""
                    }`}
                  />
                  {errors.paid_amount && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                      {errors.paid_amount}
                    </p>
                  )}
                </div>
              </div>

              {/* Bank Reference - Show only for non-cash payments */}
              {formData.payment_method &&
                formData.payment_method !== "cash" && (
                  <div className="mt-6">
                    <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                      Bank Reference <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="bank_reference"
                      value={formData.bank_reference}
                      onChange={handleInputChange}
                      placeholder="Enter bank reference number / transaction ID"
                      className={`w-full px-3 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-navy-800 dark:text-white ${
                        errors.bank_reference
                          ? "border-red-500 bg-red-50 dark:bg-red-900/20"
                          : "border-gray-300 dark:border-navy-600"
                      }`}
                    />
                    {errors.bank_reference && (
                      <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                        {errors.bank_reference}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                      Reference number for{" "}
                      {formData.payment_method === "bank"
                        ? "bank transfer"
                        : "online payment"}
                    </p>
                  </div>
                )}

              {/* Full Payment Additional Fields */}
              {formData.payment_type === "full_payment" && paymentSummary && (
                <div className="mt-6 space-y-6">
                  {/* Payment Breakdown */}
                  <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                    <h4 className="text-blue-700 dark:text-blue-300 font-medium mb-3">
                      Full Close Payment Breakdown
                    </h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-blue-600 dark:text-blue-400">
                          Principal:
                        </span>
                        <span className="font-semibold ml-2">
                          {formatCurrency(paymentSummary.remainingPrincipal)}
                        </span>
                      </div>
                      <div>
                        <span className="text-blue-600 dark:text-blue-400">
                          Interest:
                        </span>
                        <span className="font-semibold ml-2">
                          {formatCurrency(paymentSummary.remainingInterest)}
                        </span>
                      </div>
                      <div className="col-span-2 pt-2 border-t border-blue-300 dark:border-blue-700">
                        <span className="text-blue-700 dark:text-blue-300 font-semibold">
                          Base Total:
                        </span>
                        <span className="font-bold ml-2">
                          {formatCurrency(
                            paymentSummary.remainingPrincipal +
                              paymentSummary.remainingInterest
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Penalty Amount */}
                    <div>
                      <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                        Penalty Amount
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={formData.penalty_amount || ""}
                        onChange={(e) => handlePenaltyChange(e.target.value)}
                        placeholder="Enter penalty amount"
                        className="w-full px-3 py-3 border-2 border-gray-300 dark:border-navy-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 dark:bg-navy-800 dark:text-white"
                      />
                      <span className="text-xs text-gray-600 dark:text-gray-400 mt-1 block">
                        Additional penalty charges (if any)
                      </span>
                    </div>

                    {/* Discount Amount */}
                    <div>
                      <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                        Discount Amount
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={formData.discount_amount || ""}
                        onChange={(e) => handleDiscountChange(e.target.value)}
                        placeholder="Enter discount amount"
                        className="w-full px-3 py-3 border-2 border-gray-300 dark:border-navy-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 dark:bg-navy-800 dark:text-white"
                      />
                      <span className="text-xs text-gray-600 dark:text-gray-400 mt-1 block">
                        Discount offered to customer (if any)
                      </span>
                    </div>
                  </div>

                  {/* Final Calculation Display */}
                  <div className="p-4 bg-gradient-to-r from-indigo-50 to-blue-50 dark:from-navy-900 dark:to-navy-800 rounded-lg border border-indigo-200 dark:border-navy-600">
                    <h4 className="font-semibold text-indigo-700 dark:text-indigo-300 mb-3">
                      Final Amount Calculation
                    </h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">
                          Base Amount:
                        </span>
                        <span className="font-medium text-navy-700 dark:text-white">
                          {formatCurrency(formData.paid_amount || 0)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">
                          Penalty (+):
                        </span>
                        <span className="font-medium text-red-600 dark:text-red-400">
                          {formatCurrency(formData.penalty_amount)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">
                          Discount (-):
                        </span>
                        <span className="font-medium text-green-600 dark:text-green-400">
                          {formatCurrency(formData.discount_amount)}
                        </span>
                      </div>
                      <hr className="border-gray-300 dark:border-navy-600" />
                      <div className="flex justify-between">
                        <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                          Final Paid Amount:
                        </span>
                        <span className="font-bold text-lg text-indigo-700 dark:text-indigo-300">
                          {formatCurrency(formData.final_paid_amount)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Remarks */}
              <div className="mt-6">
                <label className="block text-sm font-medium text-navy-700 dark:text-gray-300 mb-2">
                  Remarks (Optional)
                </label>
                <textarea
                  name="remarks"
                  value={formData.remarks}
                  onChange={handleInputChange}
                  placeholder="Add any additional notes or remarks..."
                  rows={3}
                  className="w-full px-3 py-3 border-2 border-gray-300 dark:border-navy-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-navy-800 dark:text-white resize-none"
                />
              </div>

              {/* Submit Button */}
              <div className="mt-8 flex justify-end">
                <button
                  type="submit"
                  disabled={loading.payment}
                  className="px-8 py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-semibold rounded-lg shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center"
                >
                  {loading.payment ? (
                    <>
                      <div className="animate-spin w-5 h-5 border-2 border-white/30 border-t-white rounded-full mr-2"></div>
                      Processing...
                    </>
                  ) : (
                    <>
                      <svg
                        className="w-5 h-5 mr-2"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                      Submit Payment
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Payment History */}
          {paymentHistory.length > 0 && (
            <div className="bg-white dark:bg-navy-700 rounded-xl shadow-lg p-6">
              <h2 className="text-lg font-semibold text-navy-700 dark:text-white mb-4 flex items-center">
                <svg
                  className="w-5 h-5 mr-2"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
                Payment History ({paymentHistory.length})
              </h2>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-navy-800">
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Date
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Type
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Total
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Interest
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Principal
                      </th>
                      <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Receipt
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Balance
                      </th>
                    </tr>
                  </thead>
                  <tbody className="text-sm divide-y divide-gray-200 dark:divide-navy-600">
                    {paymentHistory.map((payment, index) => (
                      <tr
                        key={payment.payment_id || index}
                        className={`${
                          index % 2 === 0
                            ? "bg-white dark:bg-navy-800"
                            : "bg-gray-50 dark:bg-navy-900"
                        } hover:bg-blue-50 dark:hover:bg-navy-700 transition-colors`}
                      >
                        <td className="px-4 py-3 text-navy-700 dark:text-white">
                          {payment.payment_date
                            ? formatDate(payment.payment_date)
                            : "N/A"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                              payment.payment_type === "interest"
                                ? "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                                : payment.payment_type === "partial_principal"
                                ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
                                : "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                            }`}
                          >
                            {payment.payment_type === "interest" && "Interest"}
                            {payment.payment_type === "partial_principal" &&
                              "Partial"}
                            {payment.payment_type === "full_payment" &&
                              "Full Close"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-navy-700 dark:text-white">
                          {formatCurrency(payment.amount || 0)}
                        </td>
                        <td className="px-4 py-3 text-right text-blue-600 dark:text-blue-400">
                          {formatCurrency(payment.interest_amount || 0)}
                        </td>
                        <td className="px-4 py-3 text-right text-green-600 dark:text-green-400">
                          {formatCurrency(payment.principal_amount || 0)}
                        </td>
                        <td className="px-4 py-3 text-center text-gray-600 dark:text-gray-400 font-mono text-xs">
                          {payment.receipt_no ||
                            `#${String(
                              payment.payment_id || index + 1
                            ).padStart(4, "0")}`}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-orange-600 dark:text-orange-400">
                          {formatCurrency(payment.balance_amount || 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Payment History Summary */}
                <div className="bg-gray-50 dark:bg-navy-900 px-6 py-4 border-t border-gray-200 dark:border-navy-600 mt-4 rounded-b-lg">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                    <div className="text-center">
                      <p className="text-gray-600 dark:text-gray-400">
                        Total Payments
                      </p>
                      <p className="font-semibold text-navy-700 dark:text-white">
                        {paymentHistory.length}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-gray-600 dark:text-gray-400">
                        Total Amount
                      </p>
                      <p className="font-semibold text-green-600 dark:text-green-400">
                        {formatCurrency(
                          paymentHistory.reduce(
                            (sum, p) => sum + (p.amount || 0),
                            0
                          )
                        )}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-gray-600 dark:text-gray-400">
                        Interest Paid
                      </p>
                      <p className="font-semibold text-blue-600 dark:text-blue-400">
                        {formatCurrency(
                          paymentHistory.reduce(
                            (sum, p) => sum + (p.interest_amount || 0),
                            0
                          )
                        )}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-gray-600 dark:text-gray-400">
                        Principal Paid
                      </p>
                      <p className="font-semibold text-purple-600 dark:text-purple-400">
                        {formatCurrency(
                          paymentHistory.reduce(
                            (sum, p) => sum + (p.principal_amount || 0),
                            0
                          )
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

export default PledgePayment;
