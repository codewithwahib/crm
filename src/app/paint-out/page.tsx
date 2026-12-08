// app/paint-out-opr/page.tsx
'use client'

import { useState, useEffect } from 'react'
import { DM_Sans } from 'next/font/google'
import Sidebar from '@/app/Store/Components/sidebar'
import ProtectedRoute from "@/app/Components/ProtectedRoute"
import { HiSearch, HiX, HiPrinter, HiEye } from 'react-icons/hi'
import toast, { Toaster } from 'react-hot-toast'

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-dm-sans',
})

const inchesToMM = (inches: number): number => {
  return Math.round(inches * 25.4)
}

const formatDimensionMM = (widthInches: number, lengthInches: number): string => {
  const widthMM = inchesToMM(widthInches)
  const lengthMM = inchesToMM(lengthInches)
  return `${widthMM} x ${lengthMM} mm`
}

interface PartItem {
  partNo: string
  partName: string
  category: string
  storeLocation: string
  blankWidth?: number
  blankLength?: number
  blankSizeSqft: number
  sheetCost: number
  gauge: string
  material: string
  qty: number
  remainingQty?: number
  completedQty?: number
  storeItemId?: string
  inwardPartId?: string
}

interface ExtendedPartItem extends PartItem {
  originalQty?: number
  alreadyReceivedQty?: number
  maxAdditionalQty?: number
}

interface PaintInwardPart {
  partNo: string
  partName: string
  category: string
  storeLocation: string
  blankWidth?: number
  blankLength?: number
  blankSizeSqft: number
  sheetCost: number
  gauge: string
  material: string
  qty: number
  receivedQty?: number
  remainingQty?: number
  _key?: string
  storeItemId: string
}

interface PaintInwardOp {
  _id: string
  workOrderNo: string
  gatepassNo: string
  inwardChallanNo?: string
  mwo?: string
  dateIssued: string
  remarks?: string
  parts: PaintInwardPart[]
}

interface PaintOutwardOp {
  _id: string
  _createdAt: string
  workOrderNo: string
  gatepassNo: string
  inwardChallanNo?: string
  mwo?: string
  dateIssued: string
  remarks?: string
  total?: number
  parts: PartItem[]
}

interface FormData {
  workOrderNo: string
  gatepassNo: string
  inwardChallanNo: string
  mwo: string
  dateIssued: string
  remarks: string
  parts: ExtendedPartItem[]
  selectedInwardId?: string
}

export default function PaintOutwardOpList() {
  const [paintOutwardOps, setPaintOutwardOps] = useState<PaintOutwardOp[]>([])
  const [paintInwardOps, setPaintInwardOps] = useState<PaintInwardOp[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<PaintOutwardOp | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isInwardModalOpen, setIsInwardModalOpen] = useState(false)
  const [inwardSearchTerm, setInwardSearchTerm] = useState('')
  const [isLoadingInward, setIsLoadingInward] = useState(false)
  const [viewModalOpen, setViewModalOpen] = useState(false)
  const [selectedOrderForView, setSelectedOrderForView] = useState<PaintOutwardOp | null>(null)

  const [formData, setFormData] = useState<FormData>({
    workOrderNo: '',
    gatepassNo: '',
    inwardChallanNo: '',
    mwo: '',
    dateIssued: '',
    remarks: '',
    parts: [],
    selectedInwardId: ''
  })

  const generateGatepassNumber = () => {
    const date = new Date()
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0')
    return `P-OUT-${year}${month}${day}-${random}`
  }

  const formatDateTime = (dateString?: string) => {
    if (!dateString) return 'N/A'
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const calculateTotalQty = (parts: PartItem[]) => {
    if (!parts || parts.length === 0) return 0
    return parts.reduce((total, part) => total + (part.qty || 0), 0)
  }

  const calculateTotalSqft = (parts: PartItem[]) => {
    if (!parts || parts.length === 0) return 0
    return parts.reduce((total, part) => total + ((part.blankSizeSqft || 0) * (part.qty || 0)), 0)
  }

  const filteredItems = paintOutwardOps.filter(item => {
    if (!searchTerm) return true
    const searchLower = searchTerm.toLowerCase()
    return (
      (item.workOrderNo?.toLowerCase() || '').includes(searchLower) ||
      (item.gatepassNo?.toLowerCase() || '').includes(searchLower) ||
      (item.inwardChallanNo?.toLowerCase() || '').includes(searchLower) ||
      (item.mwo?.toLowerCase() || '').includes(searchLower) ||
      item.parts?.some(part =>
        part.partNo?.toLowerCase().includes(searchLower) ||
        part.partName?.toLowerCase().includes(searchLower)
      )
    )
  })

  const filteredInwardOps = paintInwardOps.filter(item => {
    if (!inwardSearchTerm) return true
    const searchLower = inwardSearchTerm.toLowerCase()
    return (
      (item.workOrderNo?.toLowerCase() || '').includes(searchLower) ||
      (item.gatepassNo?.toLowerCase() || '').includes(searchLower) ||
      (item.inwardChallanNo?.toLowerCase() || '').includes(searchLower) ||
      (item.mwo?.toLowerCase() || '').includes(searchLower) ||
      item.parts?.some(part =>
        part.partNo?.toLowerCase().includes(searchLower) ||
        part.partName?.toLowerCase().includes(searchLower)
      )
    )
  })

  const openViewModal = (order: PaintOutwardOp) => {
    setSelectedOrderForView(order)
    setViewModalOpen(true)
  }

  const handlePrintOutward = (order: PaintOutwardOp) => {
    setTimeout(() => {
      const totalOutwardQty = order.parts.reduce((sum, part) => sum + (part.qty || 0), 0)
      const totalSqft = order.parts.reduce((sum, part) => sum + ((part.blankSizeSqft || 0) * (part.qty || 0)), 0)
      const relatedInward = paintInwardOps.find(inward => inward.gatepassNo === order.inwardChallanNo)

      const printWindow = window.open('', '_blank')
      if (printWindow) {
        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>Paint Outward - ${order.workOrderNo}</title>
              <style>
                @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,wght@0,400;0,500;0,700;1,400&display=swap');
                * { font-family: 'DM Sans', sans-serif; margin: 0; padding: 0; box-sizing: border-box; }
                body { margin: 0; padding: 8px; color: #000; background: white; font-size: 12px; min-height: 100vh; }
                .print-container { max-width: 1400px; margin: 0 auto; border: 1px solid #000; display: flex; flex-direction: column; min-height: 95vh; }
                .header-section { display: flex; justify-content: space-between; padding: 5px 15px; border-bottom: 2px solid #000; }
                .logo-placeholder { width: 250px; height: 100px; display: flex; align-items: center; justify-content: center; }
                .logo-img { width: 250px; height: 100px; object-fit: contain; }
                .title-section { text-align: right; }
                .main-title { font-size: 24px; font-weight: bold; text-transform: uppercase; }
                .challan-type { font-size: 16px; font-weight: bold; padding: 4px 12px; border: 2px solid #000; display: inline-block; text-transform: uppercase; }
                .info-section { padding: 8px 15px; border-bottom: 1px solid #000; }
                .info-table { width: 100%; border-collapse: collapse; }
                .info-table td { padding: 3px 8px; }
                .info-label { font-weight: bold; }
                .data-table { width: 100%; border-collapse: collapse; border: 1px solid #000; font-size: 10px; }
                .data-table th { background: #f0f0f0; padding: 8px 4px; text-align: center; border: 1px solid #000; font-weight: bold; }
                .data-table td { padding: 6px 4px; border: 1px solid #000; }
                .numeric-cell { text-align: right; }
                .center-cell { text-align: center; }
                .inward-cell { color: #1e40af; font-weight: bold; }
                .outward-cell { color: #15803d; font-weight: bold; }
                .remaining-cell { color: #ea580c; font-weight: bold; }
                .total-row { background: #e8f5e8 !important; font-weight: bold; }
                .remarks-section { padding: 8px 15px; border-top: 1px solid #000; }
                .signature-section { padding: 10px 15px 5px 15px; border-top: 1px solid #000; }
                .signature-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 5px; }
                .signature-line { border-top: 1px solid #000; margin-top: 20px; padding-top: 3px; }
                .signature-label { font-weight: bold; text-align: center; font-size: 11px; }
                .datetime-footer { text-align: left; padding: 5px 15px; border-top: 1px solid #000; background: #f9f9f9; font-size: 11px; }
                @media print { body { padding: 3px; } .print-container { border: none; } }
              </style>
            </head>
            <body>
              <div class="print-container">
                <div class="header-section">
                  <div class="logo-placeholder">
                    <img src="/logo.png" class="logo-img" onerror="this.style.display='none'; this.parentNode.innerHTML='QADRI SPRAY TECH';" style="font-weight:bold; font-size:14px;">
                  </div>
                  <div class="title-section">
                    <div class="main-title">PAINT OUTWARD</div>
                    <div class="challan-type">WORK ORDER</div>
                  </div>
                </div>
                <div class="info-section">
                  <table class="info-table">
                    <tr>
                      <td class="info-label">M/S Qadri Spray Tech</td>
                      <td></td>
                      <td class="info-label">Work Order No:</td>
                      <td>${order.workOrderNo}</td>
                    </tr>
                    <tr>
                      <td class="info-label">Outward Gate Pass No:</td>
                      <td>${order.gatepassNo}</td>
                      <td class="info-label">Inward Gatepass (Ref):</td>
                      <td>${order.inwardChallanNo || '-'}</td>
                    </tr>
                    <tr>
                      <td class="info-label">Date Issued:</td>
                      <td>${formatDateTime(order.dateIssued)}</td>
                      <td class="info-label">Document Ref (MWO):</td>
                      <td>${order.mwo || '-'}</td>
                    </tr>
                  </table>
                </div>
                <div style="flex:1">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>S.No</th><th>Part No</th><th>Part Name</th><th>Dimensions (mm)</th>
                        <th>Material/Gauge</th><th>SQFT/Piece</th><th>Total SQFT</th>
                        <th>Inward Qty</th><th>Outward Qty</th><th>Remaining</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${order.parts.map((part, idx) => {
                        const totalSqftVal = (part.blankSizeSqft || 0) * (part.qty || 0)
                        const dimensionMM = formatDimensionMM(part.blankWidth || 0, part.blankLength || 0)
                        const inwardPart = relatedInward?.parts?.find(ip => ip.partNo === part.partNo)
                        const inwardQty = inwardPart?.qty || part.qty
                        const materialGauge = `${part.material || '-'}/${part.gauge || '-'}`
                        return `
                          <tr>
                            <td class="center-cell">${idx + 1}</td>
                            <td class="center-cell">${part.partNo}</td>
                            <td>${part.partName}</td>
                            <td class="center-cell">${dimensionMM}</td>
                            <td class="center-cell">${materialGauge}</td>
                            <td class="numeric-cell">${(part.blankSizeSqft || 0).toFixed(2)}</td>
                            <td class="numeric-cell">${totalSqftVal.toFixed(2)}</td>
                            <td class="center-cell inward-cell">${inwardQty}</td>
                            <td class="center-cell outward-cell">${part.qty}</td>
                            <td class="center-cell remaining-cell">${part.remainingQty || 0}</td>
                          </tr>
                        `
                      }).join('')}
                    </tbody>
                    <tfoot>
                      <tr class="total-row">
                        <td colspan="6" style="text-align:right">Grand Totals:</td>
                        <td class="numeric-cell">${totalSqft.toFixed(2)}</td>
                        <td class="center-cell inward-cell">${order.parts.reduce((sum, part) => {
                          const inwardPart = relatedInward?.parts?.find(ip => ip.partNo === part.partNo)
                          return sum + (inwardPart?.qty || part.qty)
                        }, 0)}</td>
                        <td class="center-cell outward-cell">${totalOutwardQty}</td>
                        <td class="center-cell remaining-cell">${order.parts.reduce((sum, part) => sum + (part.remainingQty || 0), 0)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                ${order.remarks ? `<div class="remarks-section"><div style="font-weight:bold">REMARKS:</div><div>${order.remarks}</div></div>` : ''}
                <div class="signature-section">
                  <div class="signature-grid">
                    <div><div class="signature-line"></div><div class="signature-label">Prepared By</div></div>
                    <div><div class="signature-line"></div><div class="signature-label">Store Dept.</div></div>
                    <div><div class="signature-line"></div><div class="signature-label">Accounts Dept.</div></div>
                    <div><div class="signature-line"></div><div class="signature-label">Received By</div></div>
                  </div>
                </div>
                <div class="datetime-footer">
                  Printed on: ${new Date().toLocaleDateString('en-IN')} | ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                </div>
              </div>
            </body>
          </html>
        `)
        printWindow.document.close()
        printWindow.focus()
        printWindow.print()
        printWindow.onafterprint = () => printWindow.close()
      }
    }, 100)
  }

  const fetchPaintInwardOps = async () => {
    try {
      setIsLoadingInward(true)
      const res = await fetch('/api/paint-in-opr')
      if (!res.ok) throw new Error('Failed to fetch')
      const result = await res.json()
      const data = result.success && result.data ? result.data : Array.isArray(result) ? result : []
      
      const processed = data.map((item: PaintInwardOp) => ({
        ...item,
        parts: item.parts.map((part: PaintInwardPart) => {
          const receivedQty = part.receivedQty || 0
          return {
            ...part,
            receivedQty,
            remainingQty: part.remainingQty !== undefined ? part.remainingQty : part.qty - receivedQty,
            blankWidth: part.blankWidth || 0,
            blankLength: part.blankLength || 0
          }
        })
      }))
      setPaintInwardOps(processed)
    } catch (err) {
      console.error(err)
      toast.error('Failed to load paint inward operations')
    } finally {
      setIsLoadingInward(false)
    }
  }

  const fetchPaintOutwardOps = async () => {
    try {
      const res = await fetch('/api/paint-out-opr')
      if (!res.ok) throw new Error('Failed to fetch')
      const result = await res.json()
      const data = result.success && result.data ? result.data : Array.isArray(result) ? result : []
      setPaintOutwardOps(data)
    } catch (err) {
      console.error(err)
      toast.error('Failed to load paint outward operations')
    }
  }

  useEffect(() => {
    const load = async () => {
      setIsLoading(true)
      await Promise.all([fetchPaintOutwardOps(), fetchPaintInwardOps()])
      setIsLoading(false)
    }
    load()
  }, [])

  const handleDelete = async (id: string) => {
    const item = paintOutwardOps.find(i => i._id === id)
    const workOrderNo = item?.workOrderNo || 'this item'

    toast.custom((t) => (
      <div className={`bg-white p-6 rounded-lg shadow-xl border max-w-md ${dmSans.className}`}>
        <h3 className="text-lg font-bold mb-4">Confirm Deletion</h3>
        <p className="text-gray-600 mb-6">
          Are you sure you want to delete <span className="font-semibold">{workOrderNo}</span>?
        </p>
        <div className="flex justify-end gap-3">
          <button onClick={() => toast.dismiss(t.id)} className="px-4 py-2 text-sm bg-gray-100 rounded-md">Cancel</button>
          <button
            onClick={async () => {
              toast.dismiss(t.id)
              try {
                setDeletingId(id)
                const res = await fetch(`/api/paint-out-opr?id=${id}`, { method: 'DELETE' })
                const data = await res.json()
                if (!res.ok) throw new Error(data.error || 'Failed')
                setPaintOutwardOps(prev => prev.filter(i => i._id !== id))
                await fetchPaintInwardOps()
                toast.success('Deleted successfully')
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Failed to delete')
              } finally {
                setDeletingId(null)
              }
            }}
            className="px-4 py-2 text-sm text-white bg-red-600 rounded-md"
          >
            Delete
          </button>
        </div>
      </div>
    ), { duration: Infinity })
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const resetForm = () => {
    setFormData({
      workOrderNo: '',
      gatepassNo: generateGatepassNumber(),
      inwardChallanNo: '',
      mwo: '',
      dateIssued: new Date().toISOString().slice(0, 16),
      remarks: '',
      parts: [],
      selectedInwardId: ''
    })
  }

  const openAddModal = () => {
    resetForm()
    setIsAddModalOpen(true)
  }

  const openEditModal = (item: PaintOutwardOp) => {
    setEditingItem(item)
    setFormData({
      workOrderNo: item.workOrderNo,
      gatepassNo: item.gatepassNo,
      inwardChallanNo: item.inwardChallanNo || '',
      mwo: item.mwo || '',
      dateIssued: item.dateIssued.slice(0, 16),
      remarks: item.remarks || '',
      parts: item.parts.map(p => ({
        ...p,
        originalQty: p.qty,
        alreadyReceivedQty: p.qty,
        remainingQty: p.remainingQty || 0
      })),
      selectedInwardId: ''
    })
    setIsEditModalOpen(true)
  }

  const selectPaintInwardOp = (item: PaintInwardOp) => {
    if (!item.parts?.length) {
      toast.error('No parts found')
      return
    }

    const outwardParts = item.parts
      .map(part => {
        const alreadyReceived = part.receivedQty || 0
        const available = part.qty - alreadyReceived
        return {
          partNo: part.partNo,
          partName: part.partName,
          category: part.category,
          storeLocation: part.storeLocation,
          blankWidth: part.blankWidth || 0,
          blankLength: part.blankLength || 0,
          blankSizeSqft: part.blankSizeSqft,
          sheetCost: part.sheetCost,
          gauge: part.gauge,
          material: part.material,
          qty: available > 0 ? available : 0,
          originalQty: part.qty,
          alreadyReceivedQty: alreadyReceived,
          remainingQty: available,
          storeItemId: part.storeItemId
        }
      })
      .filter(p => (p.originalQty || 0) - (p.alreadyReceivedQty || 0) > 0)

    if (outwardParts.length === 0) {
      toast.error('No remaining quantity available')
      return
    }

    setFormData(prev => ({
      ...prev,
      workOrderNo: item.workOrderNo,
      inwardChallanNo: item.gatepassNo,
      mwo: item.mwo || '',
      parts: outwardParts,
      selectedInwardId: item._id
    }))
    setIsInwardModalOpen(false)
    toast.success('Loaded successfully')
  }

  const updateOutwardQuantity = (index: number, increase: boolean) => {
    setFormData(prev => {
      const parts = [...prev.parts]
      const part = parts[index]
      const available = (part.originalQty || 0) - (part.alreadyReceivedQty || 0)

      if (increase && (part.qty || 0) < available) {
        parts[index] = { ...part, qty: (part.qty || 0) + 1 }
      } else if (!increase && (part.qty || 0) > 0) {
        parts[index] = { ...part, qty: (part.qty || 0) - 1 }
      }
      return { ...prev, parts }
    })
  }

  const removePart = (index: number) => {
    setFormData(prev => ({
      ...prev,
      parts: prev.parts.filter((_, i) => i !== index)
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.workOrderNo || !formData.gatepassNo || formData.parts.length === 0) {
      toast.error('Please fill required fields and add parts')
      return
    }

    setIsSubmitting(true)
    try {
      const payload = {
        workOrderNo: formData.workOrderNo,
        gatepassNo: formData.gatepassNo,
        inwardChallanNo: formData.inwardChallanNo,
        mwo: formData.mwo,
        dateIssued: formData.dateIssued,
        remarks: formData.remarks,
        parts: formData.parts.map(p => ({
          partNo: p.partNo,
          partName: p.partName,
          category: p.category,
          storeLocation: p.storeLocation,
          blankWidth: p.blankWidth,
          blankLength: p.blankLength,
          blankSizeSqft: p.blankSizeSqft,
          sheetCost: p.sheetCost,
          gauge: p.gauge,
          material: p.material,
          qty: p.qty,
          remainingQty: (p.originalQty || 0) - ((p.alreadyReceivedQty || 0) + p.qty),
          storeItemId: p.storeItemId
        }))
      }

      const res = await fetch('/api/paint-out-opr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error || 'Failed to create')

      await fetchPaintOutwardOps()
      await fetchPaintInwardOps()
      toast.success('Created successfully')
      setIsAddModalOpen(false)
      resetForm()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingItem) return

    setIsSubmitting(true)
    try {
      const payload = {
        id: editingItem._id,
        workOrderNo: formData.workOrderNo,
        gatepassNo: formData.gatepassNo,
        inwardChallanNo: formData.inwardChallanNo,
        mwo: formData.mwo,
        dateIssued: formData.dateIssued,
        remarks: formData.remarks,
        parts: formData.parts
      }

      const res = await fetch('/api/paint-out-opr', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error || 'Failed to update')

      await fetchPaintOutwardOps()
      toast.success('Updated successfully')
      setIsEditModalOpen(false)
      resetForm()
      setEditingItem(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center bg-white ${dmSans.className}`}>
        <div className="animate-spin rounded-full h-16 w-16 border-4 border-black border-t-transparent"></div>
      </div>
    )
  }

  return (
    <ProtectedRoute allowedUser="store">
      <div className={`min-h-screen bg-white text-gray-800 ${dmSans.variable} font-sans`}>
        <Toaster position="top-center" />
        <Sidebar />

        <main className={`max-w-7xl mx-auto px-4 py-10 space-y-8 transition-all ${
          isAddModalOpen || isEditModalOpen || isInwardModalOpen || viewModalOpen ? 'blur-sm pointer-events-none' : ''
        }`}>

          {/* Header */}
          <div className="flex flex-col gap-6 border-b pb-6">
            <div>
              <h1 className={`text-2xl sm:text-3xl pt-8 font-bold text-[#8B5E3C] ${dmSans.className}`}>
                Paint Outward Operations
              </h1>
              <p className="text-gray-600 mt-1">Manage paint outward challans and track remaining quantities</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
              <div className="relative w-full sm:w-96">
                <HiSearch className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by work order, gate pass, MWO, part..."
                  className={`w-full pl-10 pr-24 py-2 border rounded-lg focus:ring-2 focus:ring-[#8B5E3C] outline-none text-sm ${dmSans.className}`}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                {searchTerm && (
                  <button onClick={() => setSearchTerm('')} className="absolute right-16 top-2.5 text-gray-400">
                    <HiX className="w-5 h-5" />
                  </button>
                )}
                <button className="absolute right-1.5 top-1.5 px-3 py-1.5 text-sm rounded-md bg-[#8B5E3C] text-white">
                  Search
                </button>
              </div>
              <button
                onClick={openAddModal}
                className="px-4 py-2 bg-[#8B5E3C] text-white rounded-md hover:bg-[#6d4a2f] text-sm font-medium"
              >
                + Create Paint Outward
              </button>
            </div>
          </div>

          {/* ========== MAIN TABLE - NO HORIZONTAL SCROLL ========== */}
          <div className="bg-white border rounded-lg shadow-sm overflow-hidden">
            <table className={`w-full table-fixed divide-y divide-gray-200 text-xs ${dmSans.className}`}>
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-2 py-2.5 text-left font-medium text-gray-700 w-[14%]">Outward Gatepass</th>
                  <th className="px-2 py-2.5 text-left font-medium text-gray-700 w-[14%]">Document Ref (MWO)</th>
                  <th className="px-2 py-2.5 text-left font-medium text-gray-700 w-[14%]">Inward Gatepass</th>
                  <th className="px-2 py-2.5 text-left font-medium text-gray-700 w-[13%]">Date Issued</th>
                  <th className="px-2 py-2.5 text-left font-medium text-gray-700 w-[15%]">Parts</th>
                  <th className="px-2 py-2.5 text-right font-medium text-gray-700 w-[8%]">Total Qty</th>
                  <th className="px-2 py-2.5 text-right font-medium text-gray-700 w-[9%]">Total SQFT</th>
                  <th className="px-2 py-2.5 text-center font-medium text-gray-700 w-[13%]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                      No paint outward operations found
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <tr key={item._id} className="hover:bg-gray-50">
                      <td className="px-2 py-2.5 font-medium truncate" title={item.gatepassNo}>
                        {item.gatepassNo}
                      </td>
                      <td className="px-2 py-2.5 text-blue-600 font-medium truncate" title={item.mwo}>
                        {item.mwo || '-'}
                      </td>
                      <td className="px-2 py-2.5 truncate" title={item.inwardChallanNo}>
                        {item.inwardChallanNo || '-'}
                      </td>
                      <td className="px-2 py-2.5 whitespace-nowrap">
                        {formatDateTime(item.dateIssued)}
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="space-y-0.5">
                          {item.parts?.slice(0, 2).map((p, i) => (
                            <div key={i} className="truncate text-[11px]" title={p.partName}>
                              {p.partName}
                            </div>
                          ))}
                          {(item.parts?.length || 0) > 2 && (
                            <div className="text-[10px] text-gray-500">+{(item.parts?.length || 0) - 2} more</div>
                          )}
                        </div>
                      </td>
                      <td className="px-2 py-2.5 text-right font-medium">
                        {calculateTotalQty(item.parts)}
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        {calculateTotalSqft(item.parts).toFixed(2)}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          <button onClick={() => openViewModal(item)} className="text-blue-600 hover:text-blue-800 text-[11px] font-medium">
                            <HiEye className="inline w-3.5 h-3.5" /> View
                          </button>
                          <button onClick={() => handlePrintOutward(item)} className="text-blue-600 hover:text-blue-800 text-[11px] font-medium">
                            <HiPrinter className="inline w-3.5 h-3.5" /> Print
                          </button>
                          <button onClick={() => openEditModal(item)} className="text-blue-600 hover:text-blue-800 text-[11px] font-medium">
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(item._id)}
                            disabled={deletingId === item._id}
                            className={`text-red-600 hover:text-red-800 text-[11px] font-medium ${deletingId === item._id ? 'opacity-50' : ''}`}
                          >
                            {deletingId === item._id ? '...' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </main>

        {/* ==================== VIEW MODAL ==================== */}
        {viewModalOpen && selectedOrderForView && (
          <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="fixed inset-0 bg-black/50" onClick={() => setViewModalOpen(false)} />
            <div className="relative min-h-screen flex items-center justify-center p-4">
              <div className="relative bg-white rounded-lg shadow-xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
                <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center">
                  <div>
                    <h2 className={`text-xl font-bold text-[#8B5E3C] ${dmSans.className}`}>Paint Outward Details</h2>
                    <p className="text-sm text-gray-500">{selectedOrderForView.gatepassNo}</p>
                  </div>
                  <button onClick={() => setViewModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <div className="p-6 space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div><span className="text-gray-500">Work Order:</span> <p className="font-medium">{selectedOrderForView.workOrderNo}</p></div>
                    <div><span className="text-gray-500">MWO:</span> <p className="font-medium text-blue-600">{selectedOrderForView.mwo || '-'}</p></div>
                    <div><span className="text-gray-500">Inward Gatepass:</span> <p className="font-medium">{selectedOrderForView.inwardChallanNo || '-'}</p></div>
                    <div><span className="text-gray-500">Date:</span> <p className="font-medium">{formatDateTime(selectedOrderForView.dateIssued)}</p></div>
                  </div>

                  <div className="overflow-x-auto border rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-100">
                        <tr>
                          <th className="px-3 py-2 text-left">Part #</th>
                          <th className="px-3 py-2 text-left">Part Name</th>
                          <th className="px-3 py-2 text-left">Dimensions</th>
                          <th className="px-3 py-2 text-right">SQFT</th>
                          <th className="px-3 py-2 text-right">Qty</th>
                          <th className="px-3 py-2 text-right">Remaining</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedOrderForView.parts.map((p, i) => (
                          <tr key={i} className="border-t">
                            <td className="px-3 py-2">{p.partNo}</td>
                            <td className="px-3 py-2 font-medium">{p.partName}</td>
                            <td className="px-3 py-2">{formatDimensionMM(p.blankWidth || 0, p.blankLength || 0)}</td>
                            <td className="px-3 py-2 text-right">{p.blankSizeSqft}</td>
                            <td className="px-3 py-2 text-right font-medium text-green-600">{p.qty}</td>
                            <td className="px-3 py-2 text-right text-orange-600">{p.remainingQty || 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {selectedOrderForView.remarks && (
                    <div className="bg-gray-50 p-3 rounded">
                      <p className="text-sm font-medium">Remarks:</p>
                      <p className="text-sm">{selectedOrderForView.remarks}</p>
                    </div>
                  )}
                </div>

                <div className="sticky bottom-0 bg-white border-t px-6 py-4 flex justify-end gap-3">
                  <button onClick={() => { setViewModalOpen(false); openEditModal(selectedOrderForView) }} className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md">Edit</button>
                  <button onClick={() => setViewModalOpen(false)} className="px-4 py-2 text-sm bg-gray-100 rounded-md">Close</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== ADD MODAL ==================== */}
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="fixed inset-0 bg-black/50" onClick={() => { setIsAddModalOpen(false); resetForm() }} />
            <div className="relative min-h-screen flex items-center justify-center p-4">
              <div className="relative bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
                <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center">
                  <h2 className={`text-xl font-bold text-[#8B5E3C] ${dmSans.className}`}>Create Paint Outward</h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => { fetchPaintInwardOps(); setIsInwardModalOpen(true) }}
                      className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md"
                    >
                      Load from Paint Inward
                    </button>
                    <button onClick={() => { setIsAddModalOpen(false); resetForm() }} className="text-gray-400">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-1">Work Order Number *</label>
                      <input name="workOrderNo" value={formData.workOrderNo} onChange={handleChange} required readOnly className="w-full px-3 py-2 border rounded-md bg-gray-100" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Outward Gate Pass *</label>
                      <input name="gatepassNo" value={formData.gatepassNo} onChange={handleChange} required readOnly className="w-full px-3 py-2 border rounded-md bg-gray-100" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Document Ref (MWO) *</label>
                      <input name="mwo" value={formData.mwo} onChange={handleChange} required className="w-full px-3 py-2 border rounded-md bg-blue-50" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Inward Gatepass (Ref)</label>
                      <input name="inwardChallanNo" value={formData.inwardChallanNo} readOnly className="w-full px-3 py-2 border rounded-md bg-gray-100" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Date Issued *</label>
                      <input type="datetime-local" name="dateIssued" value={formData.dateIssued} onChange={handleChange} required className="w-full px-3 py-2 border rounded-md" />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium mb-1">Remarks</label>
                      <textarea name="remarks" value={formData.remarks} onChange={handleChange} rows={2} className="w-full px-3 py-2 border rounded-md" />
                    </div>
                  </div>

                  {/* Parts Table */}
                  <div>
                    <h3 className="font-semibold mb-3">Parts List</h3>
                    {formData.parts.length === 0 ? (
                      <div className="text-center py-8 text-gray-500 border-2 border-dashed rounded-lg">
                        No parts loaded. Click "Load from Paint Inward"
                      </div>
                    ) : (
                      <div className="overflow-x-auto border rounded-lg">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-100">
                            <tr>
                              <th className="px-3 py-2 text-left">Part #</th>
                              <th className="px-3 py-2 text-left">Part Name</th>
                              <th className="px-3 py-2 text-right">Inward</th>
                              <th className="px-3 py-2 text-right">Already</th>
                              <th className="px-3 py-2 text-right">Available</th>
                              <th className="px-3 py-2 text-center">Outward Qty</th>
                              <th className="px-3 py-2 text-right">Remaining</th>
                              <th className="px-3 py-2 text-center">Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {formData.parts.map((part, idx) => {
                              const available = (part.originalQty || 0) - (part.alreadyReceivedQty || 0)
                              const remaining = available - (part.qty || 0)
                              return (
                                <tr key={idx} className="border-t">
                                  <td className="px-3 py-2">{part.partNo}</td>
                                  <td className="px-3 py-2 font-medium">{part.partName}</td>
                                  <td className="px-3 py-2 text-right text-blue-600">{part.originalQty}</td>
                                  <td className="px-3 py-2 text-right text-yellow-600">{part.alreadyReceivedQty}</td>
                                  <td className="px-3 py-2 text-right text-purple-600">{available}</td>
                                  <td className="px-3 py-2 text-center">
                                    <div className="flex items-center justify-center gap-2">
                                      <button type="button" onClick={() => updateOutwardQuantity(idx, false)} className="w-7 h-7 rounded bg-red-500 text-white font-bold" disabled={(part.qty || 0) <= 0}>-</button>
                                      <span className="w-10 text-center font-semibold text-green-600">{part.qty}</span>
                                      <button type="button" onClick={() => updateOutwardQuantity(idx, true)} className="w-7 h-7 rounded bg-green-500 text-white font-bold" disabled={(part.qty || 0) >= available}>+</button>
                                    </div>
                                  </td>
                                  <td className="px-3 py-2 text-right text-orange-600 font-medium">{remaining}</td>
                                  <td className="px-3 py-2 text-center">
                                    <button type="button" onClick={() => removePart(idx)} className="text-red-600 text-xs">Remove</button>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t">
                    <button type="button" onClick={() => { setIsAddModalOpen(false); resetForm() }} className="px-6 py-2 text-sm bg-gray-100 rounded-md">Cancel</button>
                    <button type="submit" disabled={isSubmitting} className="px-6 py-2 text-sm text-white bg-[#8B5E3C] rounded-md disabled:opacity-50">
                      {isSubmitting ? 'Creating...' : 'Create Paint Outward'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* ==================== EDIT MODAL ==================== */}
        {isEditModalOpen && editingItem && (
          <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="fixed inset-0 bg-black/50" onClick={() => { setIsEditModalOpen(false); resetForm(); setEditingItem(null) }} />
            <div className="relative min-h-screen flex items-center justify-center p-4">
              <div className="relative bg-white rounded-lg shadow-xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
                <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center">
                  <h2 className={`text-xl font-bold text-[#8B5E3C] ${dmSans.className}`}>Edit Paint Outward</h2>
                  <button onClick={() => { setIsEditModalOpen(false); resetForm(); setEditingItem(null) }} className="text-gray-400">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <form onSubmit={handleEditSubmit} className="p-6 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-1">Work Order Number *</label>
                      <input name="workOrderNo" value={formData.workOrderNo} onChange={handleChange} required className="w-full px-3 py-2 border rounded-md" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Outward Gate Pass *</label>
                      <input name="gatepassNo" value={formData.gatepassNo} onChange={handleChange} required className="w-full px-3 py-2 border rounded-md" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Document Ref (MWO) *</label>
                      <input name="mwo" value={formData.mwo} onChange={handleChange} required className="w-full px-3 py-2 border rounded-md bg-blue-50" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Inward Gatepass</label>
                      <input name="inwardChallanNo" value={formData.inwardChallanNo} readOnly className="w-full px-3 py-2 border rounded-md bg-gray-100" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Date Issued *</label>
                      <input type="datetime-local" name="dateIssued" value={formData.dateIssued} onChange={handleChange} required className="w-full px-3 py-2 border rounded-md" />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium mb-1">Remarks</label>
                      <textarea name="remarks" value={formData.remarks} onChange={handleChange} rows={2} className="w-full px-3 py-2 border rounded-md" />
                    </div>
                  </div>

                  <div className="overflow-x-auto border rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-100">
                        <tr>
                          <th className="px-3 py-2 text-left">Part #</th>
                          <th className="px-3 py-2 text-left">Part Name</th>
                          <th className="px-3 py-2 text-right">Qty</th>
                          <th className="px-3 py-2 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {formData.parts.map((part, idx) => (
                          <tr key={idx} className="border-t">
                            <td className="px-3 py-2">{part.partNo}</td>
                            <td className="px-3 py-2 font-medium">{part.partName}</td>
                            <td className="px-3 py-2 text-right">{part.qty}</td>
                            <td className="px-3 py-2 text-center">
                              <button type="button" onClick={() => removePart(idx)} className="text-red-600 text-xs">Remove</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t">
                    <button type="button" onClick={() => { setIsEditModalOpen(false); resetForm(); setEditingItem(null) }} className="px-6 py-2 text-sm bg-gray-100 rounded-md">Cancel</button>
                    <button type="submit" disabled={isSubmitting} className="px-6 py-2 text-sm text-white bg-[#8B5E3C] rounded-md disabled:opacity-50">
                      {isSubmitting ? 'Updating...' : 'Update'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* ==================== INWARD SELECTION MODAL ==================== */}
        {isInwardModalOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="fixed inset-0 bg-black/50" onClick={() => { setIsInwardModalOpen(false); setInwardSearchTerm('') }} />
            <div className="relative min-h-screen flex items-center justify-center p-4">
              <div className="relative bg-white rounded-lg shadow-xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
                <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center">
                  <h2 className={`text-xl font-bold text-[#8B5E3C] ${dmSans.className}`}>Select Paint Inward Operation</h2>
                  <button onClick={() => { setIsInwardModalOpen(false); setInwardSearchTerm('') }} className="text-gray-400">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <div className="p-6">
                  <div className="mb-4 relative">
                    <HiSearch className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search by work order, gate pass, MWO..."
                      className={`w-full pl-10 pr-4 py-2 border rounded-md outline-none ${dmSans.className}`}
                      value={inwardSearchTerm}
                      onChange={(e) => setInwardSearchTerm(e.target.value)}
                    />
                  </div>

                  {isLoadingInward ? (
                    <div className="text-center py-10">
                      <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#8B5E3C] border-t-transparent mx-auto"></div>
                    </div>
                  ) : (
                    <div className="border rounded-lg overflow-hidden max-h-96 overflow-y-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 sticky top-0">
                          <tr>
                            <th className="px-3 py-2 text-left">Work Order</th>
                            <th className="px-3 py-2 text-left">MWO</th>
                            <th className="px-3 py-2 text-left">Inward Gatepass</th>
                            <th className="px-3 py-2 text-right">Total</th>
                            <th className="px-3 py-2 text-right">Received</th>
                            <th className="px-3 py-2 text-right">Remaining</th>
                            <th className="px-3 py-2 text-center">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredInwardOps.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="px-3 py-8 text-center text-gray-500">
                                No operations found
                              </td>
                            </tr>
                          ) : (
                            filteredInwardOps.map((item) => {
                              const total = item.parts?.reduce((s, p) => s + p.qty, 0) || 0
                              const received = item.parts?.reduce((s, p) => s + (p.receivedQty || 0), 0) || 0
                              const remaining = total - received
                              const hasRemaining = remaining > 0
                              return (
                                <tr key={item._id} className={`border-t ${!hasRemaining ? 'opacity-50' : ''}`}>
                                  <td className="px-3 py-2 font-medium">{item.workOrderNo}</td>
                                  <td className="px-3 py-2 text-blue-600">{item.mwo || '-'}</td>
                                  <td className="px-3 py-2">{item.gatepassNo}</td>
                                  <td className="px-3 py-2 text-right font-medium">{total}</td>
                                  <td className="px-3 py-2 text-right text-green-600">{received}</td>
                                  <td className="px-3 py-2 text-right text-orange-600 font-medium">{remaining}</td>
                                  <td className="px-3 py-2 text-center">
                                    <button
                                      onClick={() => hasRemaining && selectPaintInwardOp(item)}
                                      disabled={!hasRemaining}
                                      className={`px-3 py-1 text-xs rounded-md ${hasRemaining ? 'bg-[#8B5E3C] text-white' : 'bg-gray-300 text-gray-500 cursor-not-allowed'}`}
                                    >
                                      {hasRemaining ? 'Select' : 'Fully Received'}
                                    </button>
                                  </td>
                                </tr>
                              )
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  )
}