import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { UserData, Pledge, Customer, PledgeItem, JewellDesign } from "../types";
import {
  getPledges,
  getCustomer,
  getPledgeItems,
  getJewellDesign,
} from "../apiClient";
import { useToast } from "../contexts/ToastContext";
import { EyeIcon, CloseIcon, PrintIcon, EditIcon } from "../constants/icons";

interface PledgeListProps {
  user: UserData | null;
}

const PledgeList: React.FC<PledgeListProps> = ({ user }) => {
  const navigate = useNavigate();
  const [pledges, setPledges] = useState<Pledge[]>([]);
  const [customerNames, setCustomerNames] = useState<{ [key: number]: string }>(
    {}
  );
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [pledgesPerPage] = useState(10);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedPledge, setSelectedPledge] = useState<Pledge | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  );
  const [pledgeItems, setPledgeItems] = useState<PledgeItem[]>([]);
  const [designNames, setDesignNames] = useState<{ [key: number]: string }>({});
  const [modalLoading, setModalLoading] = useState(false);

  const toast = useToast();

  useEffect(() => {
    fetchPledges();
  }, [currentPage]);

  const fetchPledges = async () => {
    try {
      setLoading(true);
      const skip = (currentPage - 1) * pledgesPerPage;
      const data = await getPledges(skip, pledgesPerPage);
      setPledges(data);

      // Fetch customer names for all pledges
      const customerIds = [
        ...new Set(data.map((pledge) => pledge.customer_id)),
      ];
      const customerNamesMap: { [key: number]: string } = {};

      for (const customerId of customerIds) {
        try {
          const customer = await getCustomer(customerId);
          customerNamesMap[customerId] = customer.name;
        } catch (error) {
          console.error(`Failed to fetch customer ${customerId}:`, error);
          customerNamesMap[customerId] = `Customer ${customerId}`;
        }
      }

      setCustomerNames(customerNamesMap);
    } catch (error) {
      console.error("Error fetching pledges:", error);
      toast("Failed to fetch pledges", "error");
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const getStatusColor = (status: string) => {
    return status === "active"
      ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
      : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
  };

  const handleViewPledge = async (pledge: Pledge) => {
    try {
      setModalLoading(true);
      setSelectedPledge(pledge);
      setShowViewModal(true);

      // Fetch customer details
      const customer = await getCustomer(pledge.customer_id);
      setSelectedCustomer(customer);

      // Fetch pledge items
      const items = await getPledgeItems(pledge.pledge_id);
      setPledgeItems(items);

      // Fetch design names for all pledge items
      const designIds = [
        ...new Set(items.map((item) => item.jewell_design_id)),
      ];
      const designNamesMap: { [key: number]: string } = {};

      for (const designId of designIds) {
        try {
          const design = await getJewellDesign(designId);
          designNamesMap[designId] = design.design_name;
          console.log(`Fetched design ${designId}:`, design.design_name);
        } catch (error) {
          console.error(`Failed to fetch design ${designId}:`, error);
          designNamesMap[designId] = `Design ${designId}`;
        }
      }

      setDesignNames(designNamesMap);
    } catch (error) {
      console.error("Error fetching pledge details:", error);
      toast("Failed to fetch pledge details", "error");
    } finally {
      setModalLoading(false);
    }
  };

  const closeViewModal = () => {
    setShowViewModal(false);
    setSelectedPledge(null);
    setSelectedCustomer(null);
    setPledgeItems([]);
    setDesignNames({});
  };

  const handleEditPledge = (pledge: Pledge) => {
    navigate(`/pledge/edit/${pledge.pledge_id}`);
  };

  const handlePrintPledge = () => {
    if (!selectedPledge || !selectedCustomer) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Pledge Receipt - ${selectedPledge.pledge_no}</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              margin: 20px;
              color: #333;
            }
            .header {
              text-align: center;
              margin-bottom: 30px;
              border-bottom: 2px solid #333;
              padding-bottom: 20px;
            }
            .company-name {
              font-size: 24px;
              font-weight: bold;
              margin-bottom: 10px;
            }
            .receipt-title {
              font-size: 20px;
              font-weight: bold;
              color: #666;
            }
            .section {
              margin-bottom: 25px;
            }
            .section-title {
              font-size: 16px;
              font-weight: bold;
              margin-bottom: 15px;
              color: #333;
              border-bottom: 1px solid #ddd;
              padding-bottom: 5px;
            }
            .details-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 15px;
              margin-bottom: 20px;
            }
            .detail-item {
              margin-bottom: 10px;
            }
            .detail-label {
              font-weight: bold;
              color: #666;
            }
            .detail-value {
              margin-left: 10px;
              color: #333;
            }
            .items-table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 15px;
            }
            .items-table th,
            .items-table td {
              border: 1px solid #ddd;
              padding: 10px;
              text-align: left;
            }
            .items-table th {
              background-color: #f5f5f5;
              font-weight: bold;
            }
            .amount {
              font-weight: bold;
              color: #2563eb;
            }
            .footer {
              margin-top: 40px;
              text-align: center;
              font-size: 12px;
              color: #666;
            }
            @media print {
              body { margin: 0; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="company-name">SmartIva Technologies</div>
            <div class="receipt-title">Pledge Receipt</div>
          </div>

          <div class="section">
            <div class="section-title">Pledge Information</div>
            <div class="details-grid">
              <div class="detail-item">
                <span class="detail-label">Pledge No:</span>
                <span class="detail-value">${selectedPledge.pledge_no}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">Status:</span>
                <span class="detail-value">${selectedPledge.status.toUpperCase()}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">Pledge Date:</span>
                <span class="detail-value">${new Date(
                  selectedPledge.pledge_date
                ).toLocaleDateString("en-IN")}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">Due Date:</span>
                <span class="detail-value">${new Date(
                  selectedPledge.due_date
                ).toLocaleDateString("en-IN")}</span>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Customer Information</div>
            <div class="details-grid">
              <div class="detail-item">
                <span class="detail-label">Name:</span>
                <span class="detail-value">${selectedCustomer.name}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">Phone:</span>
                <span class="detail-value">${selectedCustomer.phone}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">Address:</span>
                <span class="detail-value">${selectedCustomer.address}, ${
      selectedCustomer.city
    }</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">Account Code:</span>
                <span class="detail-value">${selectedCustomer.acc_code}</span>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Financial Details</div>
            <div class="details-grid">
              <div class="detail-item">
                <span class="detail-label">Total Loan Amount:</span>
                <span class="detail-value amount">${new Intl.NumberFormat(
                  "en-IN",
                  { style: "currency", currency: "INR" }
                ).format(selectedPledge.total_loan_amount)}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">Final Amount:</span>
                <span class="detail-value amount">${new Intl.NumberFormat(
                  "en-IN",
                  { style: "currency", currency: "INR" }
                ).format(selectedPledge.final_amount)}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">Document Charges:</span>
                <span class="detail-value">${new Intl.NumberFormat("en-IN", {
                  style: "currency",
                  currency: "INR",
                }).format(selectedPledge.document_charges)}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">First Month Interest:</span>
                <span class="detail-value">${new Intl.NumberFormat("en-IN", {
                  style: "currency",
                  currency: "INR",
                }).format(selectedPledge.first_month_interest)}</span>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Item Details</div>
            <div class="details-grid">
              <div class="detail-item">
                <span class="detail-label">Item Count:</span>
                <span class="detail-value">${selectedPledge.item_count}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">Gross Weight:</span>
                <span class="detail-value">${
                  selectedPledge.gross_weight
                }g</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">Net Weight:</span>
                <span class="detail-value">${selectedPledge.net_weight}g</span>
              </div>
            </div>
            
            ${
              pledgeItems.length > 0
                ? `
              <table class="items-table">
                <thead>
                  <tr>
                    <th>Design</th>
                    <th>Condition</th>
                    <th>Gross Weight</th>
                    <th>Net Weight</th>
                    <th>Net Value</th>
                  </tr>
                </thead>
                <tbody>
                  ${pledgeItems
                    .map(
                      (item) => `
                    <tr>
                      <td>${
                        designNames[item.jewell_design_id] ||
                        `Design ${item.jewell_design_id}`
                      }</td>
                      <td>${item.jewell_condition}</td>
                      <td>${item.gross_weight}g</td>
                      <td>${item.net_weight}g</td>
                      <td class="amount">${new Intl.NumberFormat("en-IN", {
                        style: "currency",
                        currency: "INR",
                      }).format(item.net_value)}</td>
                    </tr>
                  `
                    )
                    .join("")}
                </tbody>
              </table>
            `
                : ""
            }
          </div>

          ${
            selectedPledge.remarks
              ? `
            <div class="section">
              <div class="section-title">Remarks</div>
              <div class="detail-value">${selectedPledge.remarks}</div>
            </div>
          `
              : ""
          }

          <div class="footer">
            <p>Generated on ${new Date().toLocaleString("en-IN")}</p>
            <p>This is a computer generated document.</p>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-500"></div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-navy-700 dark:text-white">
          Pledge List
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          Manage and view all pledges
        </p>
      </div>

      {/* Pledges Table */}
      <div className="bg-white dark:bg-navy-700 rounded-[20px] shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50 dark:bg-navy-800">
              <tr>
                <th className="p-4 text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Pledge No
                </th>

                <th className="p-4 text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Customer Name
                </th>
                <th className="p-4 text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Pledge Date
                </th>
                <th className="p-4 text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Due Date
                </th>
                <th className="p-4 text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Loan Amount
                </th>
                <th className="p-4 text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Final Amount
                </th>
                <th className="p-4 text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Weight (g)
                </th>
                <th className="p-4 text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Status
                </th>
                <th className="p-4 text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-navy-700 divide-y divide-gray-200 dark:divide-navy-600">
              {pledges.map((pledge) => (
                <tr
                  key={pledge.pledge_id}
                  className="hover:bg-gray-50 dark:hover:bg-navy-600 transition-colors"
                >
                  <td className="p-4 whitespace-nowrap">
                    <span className="font-semibold text-navy-700 dark:text-white">
                      {pledge.pledge_no}
                    </span>
                  </td>

                  <td className="p-4 whitespace-nowrap">
                    <span className="text-gray-600 dark:text-gray-300">
                      {customerNames[pledge.customer_id] || "Loading..."}
                    </span>
                  </td>
                  <td className="p-4 whitespace-nowrap">
                    <span className="text-gray-600 dark:text-gray-300">
                      {formatDate(pledge.pledge_date)}
                    </span>
                  </td>
                  <td className="p-4 whitespace-nowrap">
                    <span className="text-gray-600 dark:text-gray-300">
                      {formatDate(pledge.due_date)}
                    </span>
                  </td>
                  <td className="p-4 whitespace-nowrap">
                    <span className="font-medium text-gray-900 dark:text-white">
                      {formatCurrency(pledge.total_loan_amount)}
                    </span>
                  </td>
                  <td className="p-4 whitespace-nowrap">
                    <span className="font-medium text-gray-900 dark:text-white">
                      {formatCurrency(pledge.final_amount)}
                    </span>
                  </td>
                  <td className="p-4 whitespace-nowrap">
                    <div className="text-gray-600 dark:text-gray-300">
                      <div className="text-sm">
                        Gross: {pledge.gross_weight}g
                      </div>
                      <div className="text-sm">Net: {pledge.net_weight}g</div>
                    </div>
                  </td>
                  <td className="p-4 whitespace-nowrap">
                    <span
                      className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(
                        pledge.status
                      )}`}
                    >
                      {pledge.status}
                    </span>
                  </td>
                  <td className="p-4 whitespace-nowrap">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleViewPledge(pledge)}
                        className="inline-flex items-center px-3 py-2 text-sm font-medium text-blue-600 bg-blue-50 border border-transparent rounded-md hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:text-blue-400 dark:bg-navy-800 dark:hover:bg-navy-700"
                      >
                        <EyeIcon className="w-4 h-4 mr-1" />
                        View
                      </button>
                      <button
                        onClick={() => handleEditPledge(pledge)}
                        className="inline-flex items-center px-3 py-2 text-sm font-medium text-green-600 bg-green-50 border border-transparent rounded-md hover:bg-green-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 dark:text-green-400 dark:bg-navy-800 dark:hover:bg-navy-700"
                      >
                        <EditIcon className="w-4 h-4 mr-1" />
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pledges.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500 dark:text-gray-400">No pledges found</p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pledges.length > 0 && (
        <div className="mt-6 flex justify-between items-center">
          <p className="text-sm text-gray-700 dark:text-gray-300">
            Showing page {currentPage} of pledges
          </p>
          <div className="flex space-x-2">
            <button
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 dark:bg-navy-700 dark:border-navy-600 dark:text-gray-300 dark:hover:bg-navy-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <button
              onClick={() => setCurrentPage((prev) => prev + 1)}
              disabled={pledges.length < pledgesPerPage}
              className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 dark:bg-navy-700 dark:border-navy-600 dark:text-gray-300 dark:hover:bg-navy-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Pledge Details Modal */}
      {showViewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white dark:bg-navy-700 rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-navy-600">
              <h2 className="text-xl font-semibold text-navy-700 dark:text-white">
                Pledge Details - {selectedPledge?.pledge_no}
              </h2>
              <div className="flex items-center space-x-2">
                <button
                  onClick={handlePrintPledge}
                  className="inline-flex items-center px-3 py-2 text-sm font-medium text-blue-600 bg-blue-50 border border-transparent rounded-md hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:text-blue-400 dark:bg-navy-800 dark:hover:bg-navy-700"
                >
                  <PrintIcon className="w-4 h-4 mr-1" />
                  Print
                </button>
                <button
                  onClick={closeViewModal}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  <CloseIcon className="w-6 h-6" />
                </button>
              </div>
            </div>

            {modalLoading ? (
              <div className="flex justify-center items-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-500"></div>
              </div>
            ) : (
              <div className="p-6">
                {/* Customer Details Section */}
                {selectedCustomer && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-navy-700 dark:text-white mb-4">
                      Customer Information
                    </h3>
                    <div className="bg-gray-50 dark:bg-navy-800 rounded-lg p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Name
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {selectedCustomer.name}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Phone
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {selectedCustomer.phone}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Address
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {selectedCustomer.address}, {selectedCustomer.city}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Account Code
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {selectedCustomer.acc_code}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Pledge Details Section */}
                {selectedPledge && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-navy-700 dark:text-white mb-4">
                      Pledge Information
                    </h3>
                    <div className="bg-gray-50 dark:bg-navy-800 rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Pledge Date
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {formatDate(selectedPledge.pledge_date)}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Due Date
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {formatDate(selectedPledge.due_date)}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Status
                        </label>
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(
                            selectedPledge.status
                          )}`}
                        >
                          {selectedPledge.status}
                        </span>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Gross Weight
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {selectedPledge.gross_weight}g
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Net Weight
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {selectedPledge.net_weight}g
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Item Count
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {selectedPledge.item_count}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Total Loan Amount
                        </label>
                        <p className="text-gray-900 dark:text-white font-semibold">
                          {formatCurrency(selectedPledge.total_loan_amount)}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Final Amount
                        </label>
                        <p className="text-gray-900 dark:text-white font-semibold">
                          {formatCurrency(selectedPledge.final_amount)}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Document Charges
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {formatCurrency(selectedPledge.document_charges)}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          First Month Interest
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {formatCurrency(selectedPledge.first_month_interest)}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Move to Bank
                        </label>
                        <p className="text-gray-900 dark:text-white">
                          {selectedPledge.is_move_to_bank ? "Yes" : "No"}
                        </p>
                      </div>
                      {selectedPledge.remarks && (
                        <div className="md:col-span-3">
                          <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                            Remarks
                          </label>
                          <p className="text-gray-900 dark:text-white">
                            {selectedPledge.remarks}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Pledge Items Section */}
                <div>
                  <h3 className="text-lg font-semibold text-navy-700 dark:text-white mb-4">
                    Pledge Items ({pledgeItems.length})
                  </h3>
                  {pledgeItems.length > 0 ? (
                    <div className="bg-gray-50 dark:bg-navy-800 rounded-lg overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left">
                          <thead className="bg-gray-100 dark:bg-navy-900">
                            <tr>
                              <th className="p-3 text-sm font-semibold text-gray-700 dark:text-gray-300">
                                Design Details
                              </th>
                              <th className="p-3 text-sm font-semibold text-gray-700 dark:text-gray-300">
                                Condition
                              </th>
                              <th className="p-3 text-sm font-semibold text-gray-700 dark:text-gray-300">
                                Gross Weight
                              </th>
                              <th className="p-3 text-sm font-semibold text-gray-700 dark:text-gray-300">
                                Net Weight
                              </th>
                              <th className="p-3 text-sm font-semibold text-gray-700 dark:text-gray-300">
                                Net Value
                              </th>
                              <th className="p-3 text-sm font-semibold text-gray-700 dark:text-gray-300">
                                Remarks
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 dark:divide-navy-600">
                            {pledgeItems.map((item, index) => (
                              <tr key={item.pledge_item_id || index}>
                                <td className="p-3 text-gray-900 dark:text-white">
                                  <div>
                                    <div className="font-semibold">
                                      {designNames[item.jewell_design_id] ||
                                        "Loading..."}
                                    </div>
                                    <div className="text-sm text-gray-500 dark:text-gray-400">
                                      ID: {item.jewell_design_id}
                                    </div>
                                  </div>
                                </td>
                                <td className="p-3 text-gray-900 dark:text-white">
                                  <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                                    {item.jewell_condition}
                                  </span>
                                </td>
                                <td className="p-3 text-gray-900 dark:text-white">
                                  {item.gross_weight}g
                                </td>
                                <td className="p-3 text-gray-900 dark:text-white">
                                  {item.net_weight}g
                                </td>
                                <td className="p-3 text-gray-900 dark:text-white font-semibold">
                                  {formatCurrency(item.net_value)}
                                </td>
                                <td className="p-3 text-gray-900 dark:text-white">
                                  {item.remarks || "N/A"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-gray-50 dark:bg-navy-800 rounded-lg p-8 text-center">
                      <p className="text-gray-500 dark:text-gray-400">
                        No pledge items found
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white dark:bg-navy-700 rounded-lg shadow-xl max-w-5xl w-full mx-4 max-h-[95vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-navy-600">
              <h2 className="text-xl font-semibold text-navy-700 dark:text-white">
                Edit Pledge - {editingPledge?.pledge_no}
              </h2>
              <div className="flex items-center space-x-2">
                <button
                  onClick={handleSaveEdit}
                  disabled={savingEdit}
                  className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
                <button
                  onClick={closeEditModal}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  <CloseIcon className="w-6 h-6" />
                </button>
              </div>
            </div>

            {modalLoading ? (
              <div className="flex justify-center items-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-500"></div>
              </div>
            ) : (
              <div className="p-6">
                {/* Customer Details Section */}
                {editingCustomer && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-navy-700 dark:text-white mb-4">
                      Customer Information
                    </h3>
                    <div className="bg-gray-50 dark:bg-navy-800 rounded-lg p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Name
                        </label>
                        <input
                          type="text"
                          value={editingCustomer.name}
                          onChange={(e) =>
                            setEditingCustomer({
                              ...editingCustomer,
                              name: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Phone
                        </label>
                        <input
                          type="text"
                          value={editingCustomer.phone}
                          onChange={(e) =>
                            setEditingCustomer({
                              ...editingCustomer,
                              phone: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Address
                        </label>
                        <input
                          type="text"
                          value={editingCustomer.address}
                          onChange={(e) =>
                            setEditingCustomer({
                              ...editingCustomer,
                              address: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          City
                        </label>
                        <input
                          type="text"
                          value={editingCustomer.city}
                          onChange={(e) =>
                            setEditingCustomer({
                              ...editingCustomer,
                              city: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Pledge Details Section */}
                {editingPledge && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-navy-700 dark:text-white mb-4">
                      Pledge Information
                    </h3>
                    <div className="bg-gray-50 dark:bg-navy-800 rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Pledge Date
                        </label>
                        <input
                          type="date"
                          value={editingPledge.pledge_date.split("T")[0]}
                          onChange={(e) =>
                            setEditingPledge({
                              ...editingPledge,
                              pledge_date: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Due Date
                        </label>
                        <input
                          type="date"
                          value={editingPledge.due_date.split("T")[0]}
                          onChange={(e) =>
                            setEditingPledge({
                              ...editingPledge,
                              due_date: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Status
                        </label>
                        <select
                          value={editingPledge.status}
                          onChange={(e) =>
                            setEditingPledge({
                              ...editingPledge,
                              status: e.target.value as "active" | "inactive",
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Gross Weight (g)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={editingPledge.gross_weight}
                          onChange={(e) =>
                            setEditingPledge({
                              ...editingPledge,
                              gross_weight: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Net Weight (g)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={editingPledge.net_weight}
                          onChange={(e) =>
                            setEditingPledge({
                              ...editingPledge,
                              net_weight: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Item Count
                        </label>
                        <input
                          type="number"
                          value={editingPledge.item_count}
                          onChange={(e) =>
                            setEditingPledge({
                              ...editingPledge,
                              item_count: parseInt(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Total Loan Amount
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={editingPledge.total_loan_amount}
                          onChange={(e) =>
                            setEditingPledge({
                              ...editingPledge,
                              total_loan_amount:
                                parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Final Amount
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={editingPledge.final_amount}
                          onChange={(e) =>
                            setEditingPledge({
                              ...editingPledge,
                              final_amount: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Document Charges
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={editingPledge.document_charges}
                          onChange={(e) =>
                            setEditingPledge({
                              ...editingPledge,
                              document_charges: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          First Month Interest
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={editingPledge.first_month_interest}
                          onChange={(e) =>
                            setEditingPledge({
                              ...editingPledge,
                              first_month_interest:
                                parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Move to Bank
                        </label>
                        <select
                          value={
                            editingPledge.is_move_to_bank ? "true" : "false"
                          }
                          onChange={(e) =>
                            setEditingPledge({
                              ...editingPledge,
                              is_move_to_bank: e.target.value === "true",
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        >
                          <option value="false">No</option>
                          <option value="true">Yes</option>
                        </select>
                      </div>
                      <div className="md:col-span-3">
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Remarks
                        </label>
                        <textarea
                          value={editingPledge.remarks}
                          onChange={(e) =>
                            setEditingPledge({
                              ...editingPledge,
                              remarks: e.target.value,
                            })
                          }
                          rows={3}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Pledge Items Section */}
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-semibold text-navy-700 dark:text-white">
                      Pledge Items ({editingItems.length})
                    </h3>
                    <button
                      onClick={handleAddItem}
                      className="inline-flex items-center px-3 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                      Add Item
                    </button>
                  </div>

                  {editingItems.length > 0 ? (
                    <div className="space-y-4">
                      {editingItems.map((item, index) => (
                        <div
                          key={item.id || index}
                          className="bg-gray-50 dark:bg-navy-800 rounded-lg p-4 border-2 border-gray-200 dark:border-navy-600"
                        >
                          <div className="flex justify-between items-start mb-3">
                            <h4 className="font-medium text-navy-700 dark:text-white">
                              Item {index + 1}
                            </h4>
                            <button
                              onClick={() => handleRemoveItem(index)}
                              className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 text-sm font-medium"
                            >
                              Remove
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Design
                              </label>
                              <select
                                value={item.jewell_design_id}
                                onChange={(e) =>
                                  handleItemChange(
                                    index,
                                    "jewell_design_id",
                                    parseInt(e.target.value)
                                  )
                                }
                                className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                              >
                                <option value={0}>Select Design</option>
                                {allDesigns.map((design) => (
                                  <option key={design.id} value={design.id}>
                                    {design.design_name}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Condition
                              </label>
                              <input
                                type="text"
                                value={item.jewell_condition}
                                onChange={(e) =>
                                  handleItemChange(
                                    index,
                                    "jewell_condition",
                                    e.target.value
                                  )
                                }
                                className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Gross Weight (g)
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                value={item.gross_weight}
                                onChange={(e) =>
                                  handleItemChange(
                                    index,
                                    "gross_weight",
                                    parseFloat(e.target.value) || 0
                                  )
                                }
                                className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Net Weight (g)
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                value={item.net_weight}
                                onChange={(e) =>
                                  handleItemChange(
                                    index,
                                    "net_weight",
                                    parseFloat(e.target.value) || 0
                                  )
                                }
                                className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Net Value
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                value={item.net_value}
                                onChange={(e) =>
                                  handleItemChange(
                                    index,
                                    "net_value",
                                    parseFloat(e.target.value) || 0
                                  )
                                }
                                className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Remarks
                              </label>
                              <input
                                type="text"
                                value={item.remarks}
                                onChange={(e) =>
                                  handleItemChange(
                                    index,
                                    "remarks",
                                    e.target.value
                                  )
                                }
                                className="w-full px-3 py-2 border border-gray-300 dark:border-navy-600 rounded-md shadow-sm bg-white dark:bg-navy-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-gray-50 dark:bg-navy-800 rounded-lg p-8 text-center">
                      <p className="text-gray-500 dark:text-gray-400 mb-4">
                        No pledge items yet
                      </p>
                      <button
                        onClick={handleAddItem}
                        className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                      >
                        Add First Item
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PledgeList;
