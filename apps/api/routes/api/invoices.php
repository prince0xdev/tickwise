<?php

use App\Http\Controllers\Api\V1\InvoiceController;
use Illuminate\Support\Facades\Route;

Route::controller(InvoiceController::class)->group(function () {
    Route::get('invoices', 'index')->name('getInvoices')->middleware('access:invoices:read');
    Route::post('invoices', 'store')->name('postInvoices')->middleware('access:invoices:write');
    Route::get('invoices/{invoice}', 'show')->name('getInvoicesByInvoiceId')->middleware('access:invoices:read');
    Route::patch('invoices/{invoice}', 'update')->name('patchInvoicesByInvoiceId')->middleware('access:invoices:write');
    Route::delete('invoices/{invoice}', 'destroy')->name('deleteInvoicesByInvoiceId')->middleware('access:invoices:write');
    Route::post('invoices/{invoice}/issue', 'issue')->name('postInvoicesByInvoiceIdIssue')->middleware('access:invoices:write');
    Route::get('invoices/{invoice}/pdf', 'pdf')->name('getInvoicesByInvoiceIdPdf')->middleware('access:invoices:read');
});
