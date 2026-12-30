<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class InvoiceController extends Controller
{
    /**
     * List your invoices.
     *
     * GET /api/v1/invoices (v1.0)
     */
    public function index(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Create a draft from coding time.
     *
     * POST /api/v1/invoices (v1.0)
     */
    public function store(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Read an invoice.
     *
     * GET /api/v1/invoices/{invoice_id} (v1.0)
     */
    public function show(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Update a draft or its status.
     *
     * PATCH /api/v1/invoices/{invoice_id} (v1.0)
     */
    public function update(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Delete a draft.
     *
     * DELETE /api/v1/invoices/{invoice_id} (v1.0)
     */
    public function destroy(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Issue and number the invoice.
     *
     * POST /api/v1/invoices/{invoice_id}/issue (v1.0)
     */
    public function issue(): JsonResponse
    {
        return $this->notImplemented();
    }

    /**
     * Download the PDF.
     *
     * GET /api/v1/invoices/{invoice_id}/pdf (v1.0)
     */
    public function pdf(): JsonResponse
    {
        return $this->notImplemented();
    }
}
