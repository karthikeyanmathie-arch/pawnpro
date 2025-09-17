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
  const [printType, setPrintType] = useState<"full" | "content">("full"); // Print option state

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

  const handlePrintPledge = (type: "full" | "content" = "full") => {
    if (!selectedPledge || !selectedCustomer) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const isFullPrint = type === "full";
    const formatDate = (dateStr: string) =>
      new Date(dateStr).toLocaleDateString("en-IN");

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Pledge Receipt - ${selectedPledge.pledge_no}</title>
          <meta charset="UTF-8">
          <style>
            * {
              margin: 0;
              padding: 0;
              box-sizing: border-box;
            }
            
            body {
              font-family: 'Arial', sans-serif;
              line-height: 1.6;
              color: #333;
              background: #fff;
              font-size: 14px;
            }
            
            .receipt {
              max-width: 800px;
              margin: 0 auto;
              padding: 20px;
            }
            
            .header {
              text-align: center;
              border-bottom: 3px solid #2563eb;
              padding-bottom: 20px;
              margin-bottom: 30px;
            }
            
            .company-name {
              font-size: 32px;
              font-weight: bold;
              color: #2563eb;
              margin-bottom: 8px;
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            
            .receipt-title {
              font-size: 20px;
              color: #666;
              margin-bottom: 10px;
              font-weight: 600;
            }
            
            .pledge-number {
              font-size: 16px;
              color: #888;
              font-weight: 500;
            }
            
            .section {
              margin-bottom: 25px;
              background: #f8f9fa;
              padding: 15px;
              border-radius: 6px;
              border-left: 4px solid #2563eb;
            }
            
            .section-title {
              font-size: 18px;
              font-weight: bold;
              color: #2563eb;
              margin-bottom: 12px;
              border-bottom: 1px solid #e2e8f0;
              padding-bottom: 6px;
            }
            
            .info-grid {
              display: grid;
              grid-template-columns: repeat(2, 1fr);
              gap: 15px;
              margin-bottom: 15px;
            }
            
            .info-item {
              display: flex;
              justify-content: space-between;
              align-items: center;
              padding: 8px 0;
            }
            
            .info-label {
              font-weight: 600;
              color: #4a5568;
              flex: 1;
            }
            
            .info-value {
              font-weight: 500;
              color: #2d3748;
              flex: 1;
              text-align: right;
            }
            
            .amount {
              color: #059669;
              font-weight: bold;
              font-size: 16px;
            }
            
            .items-table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 10px;
              background: white;
              border-radius: 6px;
              overflow: hidden;
              box-shadow: 0 1px 3px rgba(0,0,0,0.1);
            }
            
            .items-table th {
              background: #2563eb;
              color: white;
              padding: 12px 8px;
              text-align: left;
              font-weight: 600;
              font-size: 14px;
            }
            
            .items-table td {
              padding: 10px 8px;
              border-bottom: 1px solid #e2e8f0;
              font-size: 13px;
            }
            
            .items-table tr:last-child td {
              border-bottom: none;
            }
            
            .items-table tr:nth-child(even) {
              background: #f8f9fa;
            }
            
            .financial-summary {
              background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
              color: white;
              padding: 20px;
              border-radius: 8px;
              margin-top: 25px;
            }
            
            .financial-summary .section-title {
              color: white;
              border-color: rgba(255,255,255,0.3);
              margin-bottom: 15px;
            }
            
            .final-amount {
              font-size: 24px;
              font-weight: bold;
              text-align: center;
              margin-top: 15px;
              padding-top: 15px;
              border-top: 2px solid rgba(255,255,255,0.3);
            }
            
            .footer {
              margin-top: 40px;
              text-align: center;
              padding-top: 20px;
              border-top: 2px solid #e2e8f0;
              color: #666;
              font-size: 12px;
            }
            
            .print-date {
              margin-bottom: 10px;
              font-style: italic;
            }
            
            @media print {
              .receipt {
                padding: 10px;
              }
              .section {
                break-inside: avoid;
              }
            }
            
            .status-badge {
              display: inline-block;
              padding: 4px 12px;
              border-radius: 20px;
              font-size: 12px;
              font-weight: bold;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            
            .status-active {
              background: #dcfce7;
              color: #166534;
            }
            
            .status-inactive {
              background: #fee2e2;
              color: #991b1b;
            }
          </style>
        </head>
        <body>
          <div class="receipt">
            <div class="header">
              <div class="company-name">SmartIva Technologies</div>
              <div class="receipt-title">Pledge Receipt</div>
              <div class="pledge-number">Pledge No: ${
                selectedPledge.pledge_no
              }</div>
            </div>
            
            <div class="section">
              <div class="section-title">Customer Information</div>
              <div class="info-grid">
                <div class="info-item">
                  <span class="info-label">Customer Name:</span>
                  <span class="info-value">${selectedCustomer.name}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">Phone Number:</span>
                  <span class="info-value">${selectedCustomer.phone}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">Address:</span>
                  <span class="info-value">${selectedCustomer.address}, ${
      selectedCustomer.city
    }</span>
                </div>
                <div class="info-item">
                  <span class="info-label">Account Code:</span>
                  <span class="info-value">${selectedCustomer.acc_code}</span>
                </div>
              </div>
            </div>
            
            <div class="section">
              <div class="section-title">Pledge Details</div>
              <div class="info-grid">
                <div class="info-item">
                  <span class="info-label">Pledge Date:</span>
                  <span class="info-value">${formatDate(
                    selectedPledge.pledge_date
                  )}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">Due Date:</span>
                  <span class="info-value">${formatDate(
                    selectedPledge.due_date
                  )}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">Status:</span>
                  <span class="info-value">
                    <span class="status-badge status-${selectedPledge.status}">
                      ${selectedPledge.status.toUpperCase()}
                    </span>
                  </span>
                </div>
                <div class="info-item">
                  <span class="info-label">Item Count:</span>
                  <span class="info-value">${selectedPledge.item_count}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">Gross Weight:</span>
                  <span class="info-value">${
                    selectedPledge.gross_weight
                  }g</span>
                </div>
                <div class="info-item">
                  <span class="info-label">Net Weight:</span>
                  <span class="info-value">${selectedPledge.net_weight}g</span>
                </div>
              </div>
              ${
                selectedPledge.remarks
                  ? `
                <div class="info-item">
                  <span class="info-label">Remarks:</span>
                  <span class="info-value">${selectedPledge.remarks}</span>
                </div>
              `
                  : ""
              }
            </div>
            
            <div class="section">
              <div class="section-title">Pledge Items (${
                pledgeItems.length
              })</div>
              <table class="items-table">
                <thead>
                  <tr>
                    <th>Design</th>
                    <th>Condition</th>
                    <th>Gross Wt.</th>
                    <th>Net Wt.</th>
                    <th>Net Value</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  ${pledgeItems
                    .map(
                      (item) => `
                    <tr>
                      <td>${designNames[item.jewell_design_id] || "N/A"}</td>
                      <td>${item.jewell_condition}</td>
                      <td>${item.gross_weight}g</td>
                      <td>${item.net_weight}g</td>
                      <td class="amount">${formatCurrency(item.net_value)}</td>
                      <td>${item.remarks || "-"}</td>
                    </tr>
                  `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
            
            <div class="financial-summary">
              <div class="section-title">Financial Summary</div>
              <div class="info-grid">
                <div class="info-item">
                  <span class="info-label">Total Loan Amount:</span>
                  <span class="info-value amount">${formatCurrency(
                    selectedPledge.total_loan_amount
                  )}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">Document Charges:</span>
                  <span class="info-value amount">${formatCurrency(
                    selectedPledge.document_charges
                  )}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">First Month Interest:</span>
                  <span class="info-value amount">${formatCurrency(
                    selectedPledge.first_month_interest
                  )}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">Move to Bank:</span>
                  <span class="info-value">${
                    selectedPledge.is_move_to_bank ? "Yes" : "No"
                  }</span>
                </div>
              </div>
              <div class="final-amount">
                Final Amount: ${formatCurrency(selectedPledge.final_amount)}
              </div>
            </div>
            
            <div class="footer">
              <div class="print-date">Printed on: ${new Date().toLocaleString(
                "en-IN"
              )}</div>
              <div>Generated by SmartIva Technologies Pledge Management System</div>
            </div>
          </div>
          
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();
  };

  const totalPages = Math.ceil(pledges.length / pledgesPerPage);
  const indexOfLastPledge = currentPage * pledgesPerPage;
  const indexOfFirstPledge = indexOfLastPledge - pledgesPerPage;
  const currentPledges = pledges.slice(indexOfFirstPledge, indexOfLastPledge);

  const paginate = (pageNumber: number) => setCurrentPage(pageNumber);

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-navy-700 dark:text-white">
          Pledge Management
        </h1>
        <button
          onClick={() => navigate("/pledge/create")}
          className="px-4 py-2 bg-brand-500 text-white rounded-lg hover:bg-brand-600 transition-colors"
        >
          Create New Pledge
        </button>
      </div>

      {/* Pledges Table */}
      <div className="bg-white dark:bg-navy-700 rounded-xl shadow-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50 dark:bg-navy-800 border-b border-gray-200 dark:border-navy-600">
              <tr>
                <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                  Pledge No.
                </th>
                <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                  Customer
                </th>
                <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                  Date
                </th>
                <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                  Amount
                </th>
                <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                  Weight
                </th>
                <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                  Status
                </th>
                <th className="p-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-navy-600">
              {currentPledges.map((pledge) => (
                <tr
                  key={pledge.pledge_id}
                  className="hover:bg-gray-50 dark:hover:bg-navy-800 transition-colors"
                >
                  <td className="p-4">
                    <span className="font-medium text-navy-700 dark:text-white">
                      {pledge.pledge_no}
                    </span>
                  </td>
                  <td className="p-4">
                    <div>
                      <div className="font-medium text-navy-700 dark:text-white">
                        {customerNames[pledge.customer_id] || "Loading..."}
                      </div>
                      <div className="text-sm text-gray-500">
                        ID: {pledge.customer_id}
                      </div>
                    </div>
                  </td>
                  <td className="p-4">
                    <div>
                      <div className="font-medium text-navy-700 dark:text-white">
                        {formatDate(pledge.pledge_date)}
                      </div>
                      <div className="text-sm text-gray-500">
                        Due: {formatDate(pledge.due_date)}
                      </div>
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="font-semibold text-navy-700 dark:text-white">
                      {formatCurrency(pledge.total_loan_amount)}
                    </div>
                  </td>
                  <td className="p-4">
                    <div>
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
      {totalPages > 1 && (
        <div className="flex justify-center space-x-2">
          {Array.from({ length: totalPages }, (_, i) => (
            <button
              key={i + 1}
              onClick={() => paginate(i + 1)}
              className={`px-3 py-2 text-sm rounded-md transition-colors ${
                currentPage === i + 1
                  ? "bg-brand-500 text-white"
                  : "bg-gray-200 dark:bg-navy-600 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-navy-500"
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}

      {/* View Modal */}
      {showViewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white dark:bg-navy-700 rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-navy-600">
              <h2 className="text-xl font-semibold text-navy-700 dark:text-white">
                Pledge Details - {selectedPledge?.pledge_no}
              </h2>
              <div className="flex items-center space-x-2">
                {/* Print Dropdown */}
                <div className="relative">
                  <button
                    onClick={() => handlePrintPledge("full")}
                    className="inline-flex items-center px-3 py-2 text-sm font-medium text-blue-600 bg-blue-50 border border-transparent rounded-l-md hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:text-blue-400 dark:bg-navy-800 dark:hover:bg-navy-700"
                  >
                    <PrintIcon className="w-4 h-4 mr-1" />
                    Full Print
                  </button>
                  <button
                    onClick={() => handlePrintPledge("content")}
                    className="inline-flex items-center px-3 py-2 text-sm font-medium text-blue-600 bg-blue-50 border border-l-blue-200 border-transparent rounded-r-md hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:text-blue-400 dark:bg-navy-800 dark:hover:bg-navy-700"
                  >
                    Content Only
                  </button>
                </div>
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
    </div>
  );
};

export default PledgeList;
