<?php

use App\Http\Controllers\Api\V1\InvoiceController;
use Illuminate\Support\Facades\Route;

Route::controller(InvoiceController::class)->group(function () {
    Route::get('invoices', 'index')->name('getInvoices');
    Route::post('invoices', 'store')->name('postInvoices');
    Route::get('invoices/{invoice}', 'show')->name('getInvoicesByInvoiceId');
    Route::patch('invoices/{invoice}', 'update')->name('patchInvoicesByInvoiceId');
    Route::delete('invoices/{invoice}', 'destroy')->name('deleteInvoicesByInvoiceId');
    Route::post('invoices/{invoice}/issue', 'issue')->name('postInvoicesByInvoiceIdIssue');
    Route::get('invoices/{invoice}/pdf', 'pdf')->name('getInvoicesByInvoiceIdPdf');
});
