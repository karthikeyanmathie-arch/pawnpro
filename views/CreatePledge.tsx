import React, { useState, useEffect, useCallback } from "react";
import {
  UserData,
  Customer,
  Scheme,
  JewellDesign,
  JewellCondition,
  PledgeItem,
  JewellRate,
} from "../types";
import apiClient, {
  createPledge,
  createPledgeItem,
  createPledgeWithItems,
} from "../apiClient";
import { useToast } from "../contexts/ToastContext";
import SearchableSelect, {
  SearchableOption,
} from "../components/SearchableSelect";
import { CloseIcon, DeleteIcon, UploadIcon } from "../constants/icons";

// --- Utility Functions ---
const calculateDueDate = (
  pledgeDate: string,
  durationInMonths: number
): string => {
  const date = new Date(pledgeDate);
  // Add months correctly handling year/month rollovers
  date.setMonth(date.getMonth() + durationInMonths);
  return date.toISOString().split("T")[0];
};

// Calculate Liquidation Duration using correct formula
const calculateLiquidationDuration = (
  totalValuation: number,
  loanAmount: number,
  monthlyInterest: number
): number => {
  if (monthlyInterest <= 0 || totalValuation <= loanAmount) return 0;
  // Formula: (TotalValuation - LoanAmount) / MonthlyInterest
  const duration = (totalValuation - loanAmount) / monthlyInterest;
  return Math.ceil(duration); // Round up to next whole month
};

// Format duration into years and months
const formatLiquidationDuration = (totalMonths: number): string => {
  if (totalMonths <= 0) return "0 months";

  if (totalMonths <= 12) {
    // Show only months if <= 12
    return `${totalMonths} month${totalMonths === 1 ? "" : "s"}`;
  } else {
    // Convert to years and months if > 12
    const years = Math.floor(totalMonths / 12);
    const months = totalMonths % 12;

    let result = `${years} year${years === 1 ? "" : "s"}`;
    if (months > 0) {
      result += ` ${months} month${months === 1 ? "" : "s"}`;
    }
    return result;
  }
};

// --- Helper Components ---
const InfoBlock: React.FC<{ label: string; value: React.ReactNode }> = ({
  label,
  value,
}) => (
  <div>
    <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold uppercase">
      {label}
    </p>
    <p className="text-navy-700 dark:text-white font-bold">{value}</p>
  </div>
);

const SummaryRow: React.FC<{
  label: string;
  value: string | number;
  isBold?: boolean;
}> = ({ label, value, isBold = false }) => (
  <div className="flex justify-between items-center py-2">
    <span
      className={`text-gray-600 dark:text-gray-300 ${
        isBold ? "font-bold" : ""
      }`}
    >
      {label}
    </span>
    <span
      className={`font-bold text-navy-700 dark:text-white ${
        isBold ? "text-lg" : ""
      }`}
    >
      {value}
    </span>
  </div>
);

const JewellDesignModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSave: (designName: string) => Promise<JewellDesign | null>;
}> = ({ isOpen, onClose, onSave }) => {
  const [designName, setDesignName] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (!designName) return;
    setIsSaving(true);
    const newDesign = await onSave(designName);
    if (newDesign) {
      setDesignName("");
      onClose();
    }
    setIsSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex justify-center items-center">
      <div className="bg-white dark:bg-navy-800 rounded-[20px] shadow-xl w-full max-w-sm p-6">
        <h3 className="text-xl font-bold text-navy-700 dark:text-white">
          Create New Jewell Design
        </h3>
        <input
          type="text"
          value={designName}
          onChange={(e) => setDesignName(e.target.value)}
          placeholder="Enter design name"
          className="w-full px-4 py-3 mt-4 text-navy-700 bg-lightPrimary border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-navy-900 dark:border-navy-700 dark:text-white"
        />
        <div className="flex justify-end pt-4 space-x-3">
          <button
            onClick={onClose}
            className="px-6 py-2 font-bold text-gray-700 bg-gray-200 rounded-xl hover:bg-gray-300 dark:bg-navy-600 dark:text-gray-200 dark:hover:bg-navy-500"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving || !designName}
            className="px-6 py-2 font-bold text-white bg-brand-500 rounded-xl hover:bg-brand-600 disabled:opacity-50"
          >
            {isSaving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
};

// --- Main Component ---
const CreatePledge: React.FC<{ user: UserData | null }> = ({ user }) => {
  const toast = useToast();
  // State for selections and data
  const [pledgeDate, setPledgeDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [calculatedDueDate, setCalculatedDueDate] = useState<string>("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  );
  const [selectedScheme, setSelectedScheme] = useState<Scheme | null>(null);
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [jewellConditions, setJewellConditions] = useState<JewellCondition[]>(
    []
  );
  const [items, setItems] = useState<PledgeItem[]>([]);
  const [latestRate, setLatestRate] = useState<number>(0);
  const [remarks, setRemarks] = useState("");

  // State for summary calculations
  const [summary, setSummary] = useState({
    totalItems: 0,
    totalWeight: 0,
    totalSlippageWeight: 0,
    totalValuation: 0,
    eligibleLoan: 0,
  });
  const [finalLoanAmount, setFinalLoanAmount] = useState<number>(0);
  const [documentCharge, setDocumentCharge] = useState(100);
  const [firstMonthInterest, setFirstMonthInterest] = useState(0);

  const [isDesignModalOpen, setIsDesignModalOpen] = useState(false);
  const [creatingItemIndex, setCreatingItemIndex] = useState<number | null>(
    null
  );

  // --- Data Fetching ---
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [schemesRes, conditionsRes] = await Promise.all([
          apiClient("/schemes"),
          apiClient("/jewell_conditions"),
        ]);
        if (!schemesRes.ok || !conditionsRes.ok)
          throw new Error("Failed to fetch initial data.");

        const schemesData: Scheme[] = await schemesRes.json();
        const conditionsData: JewellCondition[] = await conditionsRes.json();

        setSchemes(schemesData.filter((s) => s.status === "active"));
        setJewellConditions(
          conditionsData.filter((c) => c.status === "active")
        );
      } catch (error) {
        toast.addToast("error", {
          title: "Data Load Error",
          message: (error as Error).message,
        });
      }
    };
    fetchInitialData();
  }, [toast]);

  useEffect(() => {
    const fetchRate = async () => {
      if (selectedScheme) {
        try {
          const res = await apiClient(
            `/jewell_rates/by_type/${selectedScheme.jewell_type_id}`
          );
          if (!res.ok) {
            setLatestRate(0);
            toast.addToast("error", {
              title: "Rate Error",
              message: "No rate found for the selected scheme's jewell type.",
            });
            return;
          }
          const rates: JewellRate[] = await res.json();
          const latest = rates.sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          )[0];
          setLatestRate(latest ? latest.rate : 0);
        } catch (error) {
          setLatestRate(0);
          toast.addToast("error", {
            title: "Rate Fetch Error",
            message: (error as Error).message,
          });
        }
      } else {
        setLatestRate(0);
      }
    };
    fetchRate();
  }, [selectedScheme, toast]);

  // --- Calculations ---
  useEffect(() => {
    if (!selectedScheme) return;

    const totalItems = items.length;
    // Handle NaN values in calculations by treating them as 0
    const totalWeight = items.reduce(
      (sum, item) => sum + (isNaN(item.weight) ? 0 : item.weight),
      0
    );
    const totalValuation = items.reduce(
      (sum, item) => sum + (isNaN(item.valuation) ? 0 : item.valuation),
      0
    );

    const slippageDecimal = selectedScheme.slippage_percent / 100;
    const totalSlippageWeight = totalWeight * slippageDecimal;

    const loanDecimal = selectedScheme.loan_allowed_percent / 100;
    const eligibleLoan = totalValuation * loanDecimal;

    setSummary({
      totalItems,
      totalWeight,
      totalSlippageWeight,
      totalValuation,
      eligibleLoan,
    });

    if (finalLoanAmount > eligibleLoan) {
      setFinalLoanAmount(eligibleLoan);
    }
  }, [items, selectedScheme, finalLoanAmount]);

  // Set default loan amount when eligible loan is calculated
  useEffect(() => {
    setFinalLoanAmount(summary.eligibleLoan);
  }, [summary.eligibleLoan]);

  // Auto-calculate first month interest
  useEffect(() => {
    if (selectedScheme && finalLoanAmount > 0) {
      const interest =
        finalLoanAmount * (selectedScheme.interest_rate_monthly / 100);
      setFirstMonthInterest(interest);
    } else {
      setFirstMonthInterest(0);
    }
  }, [finalLoanAmount, selectedScheme]);

  // Auto-calculate due date when pledge date or scheme changes
  useEffect(() => {
    if (selectedScheme && pledgeDate) {
      const dueDate = calculateDueDate(pledgeDate, selectedScheme.duration);
      setCalculatedDueDate(dueDate);
    } else {
      setCalculatedDueDate("");
    }
  }, [pledgeDate, selectedScheme]);

  // --- API Search Handlers ---
  const searchCustomers = async (
    query: string
  ): Promise<SearchableOption[]> => {
    if (query.length < 2) return [];
    const res = await apiClient(
      `/customers/search?name=${query}&phone=${query}`
    );
    if (!res.ok) return [];
    const data: Customer[] = await res.json();
    return data.map((c) => ({ value: c.id, label: `${c.name} - ${c.phone}` }));
  };

  const handleSelectCustomer = async (option: SearchableOption | null) => {
    if (!option) {
      setSelectedCustomer(null);
      return;
    }
    const res = await apiClient(`/customers/${option.value}`);
    if (res.ok) {
      const customerData = await res.json();
      setSelectedCustomer(customerData);
    }
  };

  const searchDesigns = async (query: string): Promise<SearchableOption[]> => {
    if (query.length < 2) return [];
    const res = await apiClient(`/jewell_designs/search?name=${query}`);
    if (!res.ok) return [];
    const data: JewellDesign[] = await res.json();
    return data.map((d) => ({ value: d.id, label: d.design_name }));
  };

  const handleCreateDesign = async (designName: string) => {
    try {
      const res = await apiClient("/jewell_designs", {
        method: "POST",
        body: JSON.stringify({ design_name: designName, status: "active" }),
      });
      if (!res.ok) throw new Error("Failed to create jewell design.");
      const newDesign: JewellDesign = await res.json();
      toast.addToast("success", {
        title: "Success",
        message: `Design "${newDesign.design_name}" created.`,
      });

      if (creatingItemIndex !== null) {
        const updatedItems = [...items];
        updatedItems[creatingItemIndex].jewell_design_id = newDesign.id;
        updatedItems[creatingItemIndex].jewell_design_name =
          newDesign.design_name;
        setItems(updatedItems);
      }
      return newDesign;
    } catch (error) {
      toast.addToast("error", {
        title: "Creation Failed",
        message: (error as Error).message,
      });
      return null;
    }
  };

  // --- Item Grid Handlers ---
  const addItem = () => {
    const newItem: PledgeItem = {
      id: new Date().getTime().toString(), // simple unique id
      pledge_id: 0,
      jewell_design_id: 0,
      jewell_condition: jewellConditions[0]?.condition || "",
      jewell_condition_id: jewellConditions[0]?.id || 0,
      gross_weight: NaN, // Start with NaN to display empty input
      weight: NaN, // Start with NaN to display empty input
      net_weight: NaN, // Start with NaN to display empty input
      net_value: 0,
      valuation: 0,
      rate: latestRate,
      image: "",
      remarks: "",
      pledge_item_id: 0,
      created_at: new Date().toISOString(),
      imageFile: null,
      imagePreview: null,
    };
    setItems([...items, newItem]);
  };

  const removeItem = (id: string) => {
    setItems(items.filter((item) => item.id !== id));
  };

  const handleItemChange = (
    id: string,
    field: keyof PledgeItem,
    value: any
  ) => {
    const newItems = items.map((item) => {
      if (item.id === id) {
        const updatedItem = { ...item, [field]: value };

        // Update condition string when condition ID changes
        if (field === "jewell_condition_id") {
          const condition = jewellConditions.find(
            (c) => c.id === Number(value)
          );
          if (condition) {
            updatedItem.jewell_condition = condition.condition;
          }
        }

        if (field === "net_weight" || field === "rate") {
          updatedItem.valuation =
            (updatedItem.net_weight || 0) * (updatedItem.rate || 0);
          updatedItem.net_value = updatedItem.valuation;
        }
        if (field === "weight") {
          // Auto-fill net weight from weight, can be changed later
          updatedItem.net_weight = Number(value);
          updatedItem.gross_weight = Number(value);
          updatedItem.valuation =
            (updatedItem.net_weight || 0) * (updatedItem.rate || 0);
          updatedItem.net_value = updatedItem.valuation;
        }

        return updatedItem;
      }
      return item;
    });
    setItems(newItems);
  };

  const handleItemImageChange = (id: string, file: File | null) => {
    const newItems = items.map((item) => {
      if (item.id === id) {
        // Clean up old object URL to prevent memory leaks
        if (item.imagePreview) {
          URL.revokeObjectURL(item.imagePreview);
        }

        if (!file) {
          return { ...item, imageFile: null, imagePreview: null };
        }

        return {
          ...item,
          imageFile: file,
          imagePreview: URL.createObjectURL(file),
        };
      }
      return item;
    });
    setItems(newItems);
  };

  // Helper function to reset the entire form
  const resetForm = () => {
    setSelectedCustomer(null);
    setSelectedScheme(null);
    setItems([]);
    setFinalLoanAmount(0);
    setRemarks("");
    setDocumentCharge(100);
    setFirstMonthInterest(0);
    setPledgeDate(new Date().toISOString().split("T")[0]);
    setCalculatedDueDate("");
  };

  // --- Main Form Submission ---
  const handleSavePledge = async () => {
    // NOTE: Image saving is not implemented as it requires backend API endpoints
    // for uploading pledge item images, which are not currently available.
    // The UI and client-side state handling for images are in place.
    // When the backend is ready, the upload logic can be added here.

    if (
      !selectedCustomer ||
      !selectedScheme ||
      items.length === 0 ||
      finalLoanAmount <= 0 ||
      !user
    ) {
      toast.addToast("error", {
        title: "Validation Error",
        message:
          "Please select a customer, scheme, add at least one item, and ensure loan amount is positive.",
      });
      return;
    }

    // Prepare items for the unified API
    const pledgeItems = items.map((item) => ({
      jewell_design_id: item.jewell_design_id,
      jewell_condition: item.jewell_condition,
      gross_weight: item.gross_weight || item.weight || 0,
      net_weight: item.net_weight || 0,
      net_value: item.net_value || item.valuation || 0,
      remarks: item.remarks || "",
    }));

    const pledgeData = {
      customer_id: selectedCustomer.id,
      scheme_id: selectedScheme.id,
      pledge_date: pledgeDate,
      due_date: calculatedDueDate,
      document_charges: documentCharge,
      first_month_interest: firstMonthInterest,
      total_loan_amount: finalLoanAmount,
      final_amount: finalLoanAmount - firstMonthInterest - documentCharge, // Fixed: Final amount = Loan amount - charges
      status: "active" as const,
      is_move_to_bank: false,
      remarks: remarks || "",
      items: pledgeItems,
      auto_calculate_weights: true,
      auto_calculate_item_count: true,
    };

    try {
      console.log("Creating pledge with items using unified API:", pledgeData);
      const result = await createPledgeWithItems(pledgeData);
      console.log("Pledge with items created successfully:", result);

      // Show warnings if any
      if (result.warnings && result.warnings.length > 0) {
        result.warnings.forEach((warning) => {
          toast.addToast("warning", { title: "Warning", message: warning });
        });
      }

      // Get item count from response structure
      const itemCount = result.items?.length || 0;

      toast.addToast("success", {
        title: "Pledge Created!",
        message: `Pledge created with ${itemCount} items.`,
      });

      // Reset form after successful creation
      resetForm();
    } catch (error) {
      const errorMessage = error as Error;
      console.error("Pledge creation error:", errorMessage.message);

      // Handle validation errors (422)
      try {
        const errorData = JSON.parse(errorMessage.message);
        if (errorData.type === "validation" && errorData.status === 422) {
          toast.addToast("error", {
            title: "Validation Error",
            message:
              "Please check the highlighted fields and correct the errors.",
          });
          // Here you could implement field highlighting based on errorData.details
          console.error("Validation errors:", errorData.details);
          return;
        }
      } catch (parseError) {
        // Not a validation error, continue with regular error handling
      }

      toast.addToast("error", {
        title: "Save Error",
        message: errorMessage.message,
      });
    }
  };

  const finalReceiptAmount =
    finalLoanAmount - firstMonthInterest - documentCharge;

  return (
    <div className="space-y-6">
      <JewellDesignModal
        isOpen={isDesignModalOpen}
        onClose={() => setIsDesignModalOpen(false)}
        onSave={handleCreateDesign}
      />

      {/* --- Header Section --- */}
      <div className="p-6 bg-white dark:bg-navy-700 rounded-[20px] shadow-md">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <label className="text-sm font-bold text-navy-700 dark:text-gray-300">
              Search Customer
            </label>
            <SearchableSelect
              placeholder="Type customer name or phone..."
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
            />
          </div>
          <div>
            <label className="text-sm font-bold text-navy-700 dark:text-gray-300">
              Select Scheme
            </label>
            <select
              value={selectedScheme?.id || ""}
              onChange={(e) =>
                setSelectedScheme(
                  schemes.find((s) => s.id === Number(e.target.value)) || null
                )
              }
              disabled={!selectedCustomer}
              className="w-full px-4 py-3 mt-1 text-navy-700 bg-lightPrimary border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-navy-900 dark:border-navy-700 dark:text-white disabled:opacity-50"
            >
              <option value="" disabled>
                Select a scheme
              </option>
              {schemes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.scheme_name} ({s.prefix})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-bold text-navy-700 dark:text-gray-300">
              Pledge Date
            </label>
            <input
              type="date"
              value={pledgeDate}
              onChange={(e) => setPledgeDate(e.target.value)}
              className="w-full px-4 py-3 mt-1 text-navy-700 bg-lightPrimary border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-navy-900 dark:border-navy-700 dark:text-white"
            />
          </div>
          {calculatedDueDate && (
            <div>
              <label className="text-sm font-bold text-navy-700 dark:text-gray-300">
                Due Date (Auto-calculated)
              </label>
              <input
                type="date"
                value={calculatedDueDate}
                disabled
                className="w-full px-4 py-3 mt-1 text-navy-700 bg-gray-100 border border-gray-200 rounded-xl cursor-not-allowed dark:bg-navy-800 dark:border-navy-700 dark:text-gray-300"
              />
            </div>
          )}
        </div>
        {(selectedCustomer || selectedScheme) && (
          <div className="mt-6 pt-4 border-t border-gray-200 dark:border-navy-600 grid grid-cols-2 md:grid-cols-4 gap-4">
            {selectedCustomer && (
              <>
                <InfoBlock label="Customer" value={selectedCustomer.name} />
                <InfoBlock
                  label="Address"
                  value={`${selectedCustomer.address}, ${selectedCustomer.city}`}
                />
              </>
            )}
            {selectedScheme && (
              <>
                <InfoBlock label="Scheme" value={selectedScheme.scheme_name} />
                <InfoBlock
                  label="Interest"
                  value={`${selectedScheme.interest_rate_monthly}% / month`}
                />
              </>
            )}
          </div>
        )}
      </div>

      {/* --- Items Grid Section --- */}
      <div className="p-6 bg-white dark:bg-navy-700 rounded-[20px] shadow-md">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold text-navy-700 dark:text-white">
            Jewell Items
          </h3>
          <button
            onClick={addItem}
            disabled={!selectedScheme || !latestRate}
            className="px-4 py-2 font-bold text-white bg-brand-500 rounded-xl hover:bg-brand-600 disabled:opacity-50"
          >
            Add Item
          </button>
        </div>
        <div className="overflow-auto h-96">
          <table className="w-full min-w-[950px]">
            <thead>
              <tr className="border-b border-gray-200 dark:border-navy-600">
                <th className="p-2 text-left text-sm font-semibold text-gray-500 dark:text-gray-400 w-[25%]">
                  Jewell Design
                </th>
                <th className="p-2 text-left text-sm font-semibold text-gray-500 dark:text-gray-400 w-[15%]">
                  Condition
                </th>
                <th className="p-2 text-left text-sm font-semibold text-gray-500 dark:text-gray-400 w-[12%]">
                  Weight (g)
                </th>
                <th className="p-2 text-left text-sm font-semibold text-gray-500 dark:text-gray-400 w-[12%]">
                  Net Wt. (g)
                </th>
                <th className="p-2 text-left text-sm font-semibold text-gray-500 dark:text-gray-400 w-[15%]">
                  Valuation
                </th>
                <th className="p-2 text-left text-sm font-semibold text-gray-500 dark:text-gray-400 w-[15%]">
                  Image
                </th>
                <th className="p-2 w-[5%]"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={item.id}>
                  <td className="p-2">
                    <SearchableSelect
                      placeholder="Search design..."
                      value={
                        item.jewell_design_id
                          ? {
                              value: item.jewell_design_id,
                              label: item.jewell_design_name || "",
                            }
                          : null
                      }
                      onSearch={searchDesigns}
                      onChange={(opt) => {
                        const designName = opt ? opt.label : "";
                        const designId = opt ? opt.value : null;
                        const newItems = items.map((i) =>
                          i.id === item.id
                            ? {
                                ...i,
                                jewell_design_id: designId as number | null,
                                jewell_design_name: designName,
                              }
                            : i
                        );
                        setItems(newItems);
                      }}
                      onCreateNew={(inputValue) => {
                        handleItemChange(
                          item.id,
                          "jewell_design_name",
                          inputValue
                        );
                        setCreatingItemIndex(index);
                        setIsDesignModalOpen(true);
                      }}
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={item.jewell_condition_id || ""}
                      onChange={(e) =>
                        handleItemChange(
                          item.id,
                          "jewell_condition_id",
                          Number(e.target.value)
                        )
                      }
                      className="w-full p-3 bg-lightPrimary dark:bg-navy-900 border border-gray-200 dark:border-navy-700 rounded-xl focus:outline-none"
                    >
                      {jewellConditions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.condition}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={isNaN(item.weight) ? "" : item.weight}
                      onChange={(e) =>
                        handleItemChange(
                          item.id,
                          "weight",
                          e.target.value === "" ? NaN : Number(e.target.value)
                        )
                      }
                      placeholder="Enter weight"
                      className="w-full p-3 bg-lightPrimary dark:bg-navy-900 border border-gray-200 dark:border-navy-700 rounded-xl focus:outline-none"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={isNaN(item.net_weight) ? "" : item.net_weight}
                      onChange={(e) =>
                        handleItemChange(
                          item.id,
                          "net_weight",
                          e.target.value === "" ? NaN : Number(e.target.value)
                        )
                      }
                      className="w-full p-3 bg-lightPrimary dark:bg-navy-900 border border-gray-200 dark:border-navy-700 rounded-xl focus:outline-none"
                    />
                  </td>
                  <td className="p-2 font-bold text-navy-700 dark:text-white">
                    ₹{item.valuation.toFixed(2)}
                  </td>
                  <td className="p-2">
                    <div className="flex items-center space-x-2">
                      {item.imagePreview ? (
                        <>
                          <img
                            src={item.imagePreview}
                            alt="preview"
                            className="w-12 h-12 object-cover rounded-md"
                          />
                          <button
                            onClick={() => handleItemImageChange(item.id, null)}
                            className="p-1 rounded-full text-red-500 hover:bg-red-100 dark:hover:bg-navy-600"
                          >
                            <DeleteIcon className="h-4 w-4" />
                          </button>
                        </>
                      ) : (
                        <label className="cursor-pointer p-3 rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-navy-600">
                          <UploadIcon className="h-6 w-6" />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleItemImageChange(
                                item.id,
                                e.target.files ? e.target.files[0] : null
                              )
                            }
                          />
                        </label>
                      )}
                    </div>
                  </td>
                  <td className="p-2 text-center">
                    <button
                      onClick={() => removeItem(item.id)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <DeleteIcon className="h-5 w-5" />
                    </button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center p-4 text-gray-500">
                    No items added.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- Bottom Section --- */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 bg-white dark:bg-navy-700 rounded-[20px] shadow-md space-y-2">
          <h3 className="text-xl font-bold text-navy-700 dark:text-white mb-2">
            Summary
          </h3>
          <SummaryRow label="Total Items" value={summary.totalItems} />
          <SummaryRow
            label="Total Weight"
            value={`${summary.totalWeight.toFixed(2)} g`}
          />
          <SummaryRow
            label="Total Slippage Weight"
            value={`${summary.totalSlippageWeight.toFixed(2)} g`}
          />
          <SummaryRow
            label="Total Valuation"
            value={`₹ ${summary.totalValuation.toFixed(2)}`}
          />
          <div className="!mt-4 pt-4 border-t border-gray-200 dark:border-navy-600">
            <SummaryRow
              label="Eligible Loan Amount"
              value={`₹ ${summary.eligibleLoan.toFixed(2)}`}
            />
          </div>
          <div>
            <label className="text-sm font-bold text-navy-700 dark:text-gray-300 mt-4 block">
              Remarks
            </label>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={3}
              placeholder="Add any notes for this pledge..."
              className="w-full px-4 py-3 mt-1 text-navy-700 bg-lightPrimary border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-navy-900 dark:border-navy-700 dark:text-white"
            />
          </div>
        </div>
        <div className="p-6 bg-white dark:bg-navy-700 rounded-[20px] shadow-md flex flex-col justify-between">
          <div>
            <h3 className="text-xl font-bold text-navy-700 dark:text-white mb-4">
              Final Loan
            </h3>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-bold text-navy-700 dark:text-gray-300">
                  Final Loan Amount
                </label>
                <input
                  type="number"
                  value={finalLoanAmount}
                  onChange={(e) =>
                    setFinalLoanAmount(
                      Math.min(Number(e.target.value), summary.eligibleLoan)
                    )
                  }
                  max={summary.eligibleLoan}
                  className="w-full px-4 py-3 mt-1 text-2xl font-bold text-navy-700 bg-lightPrimary border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-navy-900 dark:border-navy-700 dark:text-white"
                />
              </div>
              <div>
                <label className="text-sm font-bold text-navy-700 dark:text-gray-300">
                  First Month Interest
                </label>
                <input
                  type="number"
                  value={firstMonthInterest.toFixed(2)}
                  readOnly
                  className="w-full px-4 py-2 mt-1 font-bold text-navy-700 bg-gray-100 border border-gray-200 rounded-xl focus:outline-none dark:bg-navy-800 dark:border-navy-700 dark:text-gray-300"
                />
              </div>
              <div>
                <label className="text-sm font-bold text-navy-700 dark:text-gray-300">
                  Document Charge
                </label>
                <input
                  type="number"
                  value={documentCharge}
                  onChange={(e) => setDocumentCharge(Number(e.target.value))}
                  className="w-full px-4 py-2 mt-1 font-bold text-navy-700 bg-lightPrimary border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-navy-900 dark:border-navy-700 dark:text-white"
                />
              </div>

              {/* Auto-Display Information when Final Pledge Amount is entered */}
              {finalLoanAmount > 0 && (
                <div className="!mt-4 p-4 bg-blue-50 border border-blue-200 rounded-xl dark:bg-navy-800 dark:border-navy-600">
                  <h4 className="text-sm font-bold text-blue-700 dark:text-blue-300 mb-3">
                    Quick Summary
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">
                        Total Valuation:
                      </span>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        ₹{summary.totalValuation.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">
                        Monthly Interest:
                      </span>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {selectedScheme?.interest_rate_monthly || 0}% (₹
                        {firstMonthInterest.toLocaleString("en-IN")})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">
                        Loan Amount:
                      </span>
                      <span className="font-semibold text-blue-700 dark:text-blue-300">
                        ₹{finalLoanAmount.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">
                        Liquidation Duration:
                      </span>
                      <span className="font-semibold text-orange-600 dark:text-orange-400">
                        {(() => {
                          // Calculate liquidation duration using correct formula
                          const calculatedDuration =
                            calculateLiquidationDuration(
                              summary.totalValuation,
                              finalLoanAmount,
                              firstMonthInterest
                            );
                          return formatLiquidationDuration(calculatedDuration);
                        })()}
                      </span>
                    </div>
                  </div>

                  {/* Formula explanation tooltip */}
                  <div className="mt-3 pt-2 border-t border-blue-200 dark:border-navy-600">
                    <p className="text-xs text-blue-600 dark:text-blue-400 italic">
                      💡 Liquidation Duration = (Total Valuation - Loan Amount)
                      ÷ Monthly Interest
                    </p>
                  </div>
                </div>
              )}

              <div className="!mt-6 pt-4 border-t-2 border-dashed border-gray-300 dark:border-navy-600">
                <SummaryRow
                  label="Final Receipt Amount"
                  value={`₹ ${finalReceiptAmount.toFixed(2)}`}
                  isBold={true}
                />
              </div>
            </div>
          </div>
          <button
            onClick={handleSavePledge}
            className="w-full mt-4 py-3 font-bold text-white bg-brand-500 rounded-xl hover:bg-brand-600 disabled:opacity-50"
          >
            Save Pledge
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreatePledge;
