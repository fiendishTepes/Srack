// app.js

document.addEventListener('DOMContentLoaded', () => {
    
    // --- Globals & State ---
    const DB_KEY = 'myMoneyApp';
    let AppData = {};
    let myChartInstance = null;
    let editTransactionModal;
    let editDebtModal; 
    const pageTitle = document.getElementById('pageTitle');
    const today = new Date();
    const currentISODate = today.toISOString().split('T')[0];
    const currentISOMonth = today.toISOString().slice(0, 7); // YYYY-MM

    // (ใหม่) Array สำหรับชื่อเดือนภาษาไทย
    const thaiMonths = [
        "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", 
        "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
    ];

    // --- Utility Functions ---

    // 1. โหลดข้อมูล (ไม่เปลี่ยนแปลง)
    function loadData() {
        const data = localStorage.getItem(DB_KEY);
        if (data) {
            AppData = JSON.parse(data);
        } else {
            AppData = {
                currentAccount: "default",
                accounts: {
                    "default": { transactions: [], debts: [] }
                }
            };
        }
        if (!AppData.accounts.default) {
             AppData.accounts.default = { transactions: [], debts: [] };
        }
        if (!AppData.accounts[AppData.currentAccount]) {
            AppData.currentAccount = "default";
        }
        saveData();
    }

    // 2. บันทึกข้อมูล (ไม่เปลี่ยนแปลง)
    function saveData() {
        localStorage.setItem(DB_KEY, JSON.stringify(AppData));
    }

    // 3. ดึงข้อมูลบัญชีปัจจุบัน (ไม่เปลี่ยนแปลง)
    function getCurrentAccountData() {
        return AppData.accounts[AppData.currentAccount];
    }
    
    // 4. แปลงไฟล์เป็น Base64 (ไม่เปลี่ยนแปลง)
    function fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
        });
    }

    // 5. แสดงผล UI ทั้งหมด (ไม่เปลี่ยนแปลง)
    function renderAll() {
        renderAccountSelector();
        renderDashboard(); 
        renderTransactions(); 
        renderDebts();
        
        document.getElementById('currentAccountNameLabel').textContent = AppData.currentAccount;
    }
    
    // 6. ฟังก์ชันคำนวณ PMT (ยอดผ่อนต่อเดือน) (ไม่เปลี่ยนแปลง)
    function calculatePMT(principal, annualInterestRate, termMonths) {
        if (!termMonths || termMonths <= 0) return 0; 
        if (annualInterestRate === 0) {
             return termMonths > 0 ? principal / termMonths : 0;
        }
        const monthlyRate = (annualInterestRate / 100) / 12;
        const numerator = monthlyRate * Math.pow(1 + monthlyRate, termMonths);
        const denominator = Math.pow(1 + monthlyRate, termMonths) - 1;
        if (denominator === 0) return termMonths > 0 ? principal / termMonths : 0; 
        return principal * (numerator / denominator);
    }
    
    // 7. ฟังก์ชันคำนวณวันคงเหลือ (ไม่เปลี่ยนแปลง)
    function getDaysUntilDue(paymentDay) {
        const today = new Date();
        const todayDate = today.getDate();
        
        let targetDate = new Date(today.getFullYear(), today.getMonth(), paymentDay);

        if (todayDate >= paymentDay) {
            targetDate.setMonth(targetDate.getMonth() + 1);
        }
        
        const currentMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
        const targetMidnight = targetDate.getTime();
        const diffMs = targetMidnight - currentMidnight;
        
        const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        
        let statusClass = 'due-date-safe'; // เขียว
        let statusText = `(เหลืออีก ${diffDays} วัน)`;

        if (diffDays <= 0) { 
             statusClass = 'due-date-overdue';
             statusText = `(ถึงกำหนดชำระ!)`;
        } else if (diffDays <= 7) {
            statusClass = 'due-date-soon'; // เหลือง
            statusText = `(เหลือ ${diffDays} วัน)`;
        } 
        
        return { diffDays, statusClass, statusText };
    }


    // --- Feature: Navigation & UI --- (ไม่เปลี่ยนแปลง)
    function showPage(pageId) {
        document.querySelectorAll('.page-content').forEach(page => {
            page.classList.add('d-none');
        });
        
        const activePage = document.getElementById(`page-${pageId}`);
        if (activePage) {
            activePage.classList.remove('d-none');
        }
        
        const link = document.querySelector(`.nav-link[data-page="${pageId}"]`);
        if(link && link.querySelector('span')) { 
             pageTitle.textContent = link.querySelector('span').textContent;
        }


         document.querySelectorAll('#sidebar .nav-link').forEach(navLink => {
            navLink.classList.remove('active');
         });
         if(link) link.classList.add('active'); 
    }
    
    document.getElementById('sidebarCollapseBtn').addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('collapsed');
    });

    document.querySelectorAll('#sidebar .nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const pageId = e.currentTarget.dataset.page;
            showPage(pageId);
        });
    });


    // --- Feature: Account Management --- (ไม่เปลี่ยนแปลง)
    function renderAccountSelector() {
        const selector = document.getElementById('accountSelector');
        selector.innerHTML = ''; 
        Object.keys(AppData.accounts).forEach(accName => {
            const option = document.createElement('option');
            option.value = accName;
            option.textContent = accName;
            if (accName === AppData.currentAccount) {
                option.selected = true;
            }
            selector.appendChild(option);
        });
    }

    window.switchAccount = function() {
        const selector = document.getElementById('accountSelector');
        AppData.currentAccount = selector.value;
        saveData();
        renderAll();
        Swal.fire('สลับบัญชี', `กำลังใช้งานบัญชี ${AppData.currentAccount}`, 'success');
    }

    document.getElementById('createAccountBtn').addEventListener('click', () => {
        const input = document.getElementById('newAccountName');
        const newName = input.value.trim();
        if (newName && !AppData.accounts[newName]) {
            AppData.accounts[newName] = { transactions: [], debts: [] };
            AppData.currentAccount = newName;
            saveData();
            renderAll();
            input.value = '';
            Swal.fire('สำเร็จ!', 'สร้างบัญชีใหม่แล้ว', 'success');
        } else if (AppData.accounts[newName]) {
            Swal.fire('ผิดพลาด', 'มีบัญชีชื่อนี้อยู่แล้ว', 'error');
        }
    });
    
    document.getElementById('renameAccountBtn').addEventListener('click', () => {
        const input = document.getElementById('renameAccountInput');
        const newName = input.value.trim();
        const oldName = AppData.currentAccount;
        
        if (oldName === 'default') {
             Swal.fire('ผิดพลาด', 'ไม่สามารถเปลี่ยนชื่อบัญชี "default" ได้', 'warning');
             return;
        }
        if (!newName || newName === oldName) return;
        if (AppData.accounts[newName]) {
            Swal.fire('ผิดพลาด', 'มีบัญชีชื่อนี้อยู่แล้ว', 'error');
            return;
        }

        AppData.accounts[newName] = AppData.accounts[oldName];
        delete AppData.accounts[oldName];
        AppData.currentAccount = newName;
        saveData();
        renderAll();
        input.value = '';
        Swal.fire('สำเร็จ!', 'เปลี่ยนชื่อบัญชีแล้ว', 'success');
    });

    document.getElementById('deleteAccountBtn').addEventListener('click', () => {
        const accountToDelete = AppData.currentAccount;
        if (accountToDelete === 'default') {
            Swal.fire('ผิดพลาด', 'ไม่สามารถลบบัญชี "default" ได้', 'error');
            return;
        }
        if (Object.keys(AppData.accounts).length <= 1) {
             Swal.fire('ผิดพลาด', 'ไม่สามารถลบบัญชีสุดท้ายได้', 'error');
             return;
        }
        
        Swal.fire({
            title: `ยืนยันการลบ`,
            text: `คุณต้องการลบบัญชี "${accountToDelete}" ใช่หรือไม่? ข้อมูลทั้งหมดในบัญชีนี้จะหายไป!`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'ลบ',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#d33'
        }).then((result) => {
            if (result.isConfirmed) {
                delete AppData.accounts[accountToDelete];
                AppData.currentAccount = 'default';
                saveData();
                renderAll();
                Swal.fire('ลบสำเร็จ!', 'บัญชีถูกลบแล้ว', 'success');
            }
        });
    });


    // --- Feature: Transactions --- (ไม่เปลี่ยนแปลง)
    document.getElementById('transactionForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const type = document.getElementById('trType').value;
        const date = document.getElementById('trDate').value;
        const desc = document.getElementById('trDesc').value;
        const amount = parseFloat(document.getElementById('trAmount').value);
        const imageFile = document.getElementById('trImage').files[0];

        if (!date || !desc || isNaN(amount) || amount <= 0) {
            Swal.fire('ข้อมูลไม่ครบ', 'กรุณากรอกข้อมูลให้ถูกต้อง', 'warning');
            return;
        }

        let imageBase64 = null;
        if (imageFile) {
            try {
                if(imageFile.size > 2 * 1024 * 1024) { 
                   Swal.fire('ไฟล์ใหญ่ไป', 'แนะนำให้ใช้รูปขนาดไม่เกิน 2MB', 'warning');
                   return;
                }
                imageBase64 = await fileToBase64(imageFile);
            } catch (error) {
                console.error("Error encoding image:", error);
                Swal.fire('ผิดพลาด', 'ไม่สามารถแปลงรูปภาพได้', 'error');
                return;
            }
        }
        
        const newTransaction = {
            id: Date.now(), 
            type: type,
            date: date,
            desc: desc,
            amount: amount,
            image: imageBase64
        };

        const currentData = getCurrentAccountData();
        currentData.transactions.push(newTransaction);
        currentData.transactions.sort((a, b) => new Date(b.date) - new Date(a.date)); 

        saveData();
        renderTransactions(); 
        renderDashboard(); 
        document.getElementById('transactionForm').reset();
        document.getElementById('trDate').value = currentISODate; // ตั้งวันที่กลับเป็นวันนี้
        Swal.fire('บันทึกสำเร็จ!', '', 'success');
    });
    
    document.getElementById('trFilterMode').addEventListener('change', () => {
        const mode = document.getElementById('trFilterMode').value;
        if (mode === 'daily') {
            document.getElementById('trFilterDailyGroup').style.display = 'block';
            document.getElementById('trFilterRangeGroup').style.display = 'none';
            document.getElementById('trFilterRangeGroup2').style.display = 'none';
        } else {
            document.getElementById('trFilterDailyGroup').style.display = 'none';
            document.getElementById('trFilterRangeGroup').style.display = 'block';
            document.getElementById('trFilterRangeGroup2').style.display = 'block';
        }
        renderTransactions(); 
    });
    
    document.getElementById('trFilterDate').addEventListener('change', renderTransactions);
    document.getElementById('trFilterStart').addEventListener('change', renderTransactions);
    document.getElementById('trFilterEnd').addEventListener('change', renderTransactions);

    function renderTransactions() {
        const list = document.getElementById('transactionList');
        const data = getCurrentAccountData();
        list.innerHTML = '';
        
        const mode = document.getElementById('trFilterMode').value;
        const filterDate = document.getElementById('trFilterDate').value; 
        const startDate = document.getElementById('trFilterStart').value;
        const endDate = document.getElementById('trFilterEnd').value;

        let filteredTransactions = [];
        
        if (mode === 'daily') {
            filteredTransactions = data.transactions.filter(tr => tr.date === filterDate);
        } else if (mode === 'range' && startDate && endDate) {
            filteredTransactions = data.transactions.filter(tr => tr.date >= startDate && tr.date <= endDate);
        } else if (mode === 'range' && startDate) { 
             filteredTransactions = data.transactions.filter(tr => tr.date >= startDate);
        } else if (mode === 'range' && endDate) { 
             filteredTransactions = data.transactions.filter(tr => tr.date <= endDate);
        } else if (mode === 'daily' && !filterDate) { 
             filteredTransactions = data.transactions.filter(tr => tr.date === currentISODate);
        } else {
             filteredTransactions = data.transactions.filter(tr => tr.date === filterDate); 
        }

        filteredTransactions.sort((a, b) => new Date(b.date) - new Date(a.date));
        
        if (filteredTransactions.length === 0) {
            list.innerHTML = '<div class="list-group-item">ไม่พบรายการในวันที่เลือก</div>';
            return;
        }

        filteredTransactions.forEach(tr => {
            const item = document.createElement('div');
            item.className = 'list-group-item';
            const isIncome = tr.type === 'income';
            const colorClass = isIncome ? 'text-success' : 'text-danger';
            const icon = isIncome ? 'bi-plus-circle-fill' : 'bi-dash-circle-fill';
            
            item.innerHTML = `
                <div class="d-flex w-100 justify-content-between">
                    <div>
                        <h5 class="mb-1 ${colorClass}">
                            <i class="bi ${icon}"></i> ${tr.desc}
                        </h5>
                        <p class="mb-1 fw-bold ${colorClass}">
                            ${isIncome ? '+' : '-'} ฿${tr.amount.toFixed(2)}
                        </p>
                        ${tr.image ? '<img src="'+tr.image+'" alt="receipt" width="100" class="img-thumbnail mt-2">' : ''}
                    </div>
                    <div class="d-flex flex-column align-items-end">
                        <small class="mb-2">${tr.date}</small>
                        <div class="action-buttons">
                            <button class="btn btn-sm btn-warning btn-edit-tr" data-id="${tr.id}" title="แก้ไข">
                                <i class="bi bi-pencil-fill"></i>
                            </button>
                            <button class="btn btn-sm btn-danger btn-delete-tr" data-id="${tr.id}" title="ลบ">
                                <i class="bi bi-trash-fill"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;
            list.appendChild(item);
        });
    }

    document.getElementById('transactionList').addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button) return;
        const id = Number(button.dataset.id);

        if (button.classList.contains('btn-delete-tr')) {
            deleteTransaction(id);
        } else if (button.classList.contains('btn-edit-tr')) {
            openEditTransactionModal(id);
        }
    });

    function deleteTransaction(id) {
        Swal.fire({
            title: 'ยืนยันการลบ',
            text: 'คุณต้องการลบรายการนี้ใช่หรือไม่?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'ลบ',
            cancelButtonText: 'ยกเลิก'
        }).then((result) => {
            if (result.isConfirmed) {
                const data = getCurrentAccountData();
                data.transactions = data.transactions.filter(tr => tr.id !== id);
                saveData();
                renderTransactions(); 
                renderDashboard(); 
                Swal.fire('ลบแล้ว!', '', 'success');
            }
        });
    }

    function openEditTransactionModal(id) {
        const data = getCurrentAccountData();
        const transaction = data.transactions.find(tr => tr.id === id);
        if (!transaction) return;
        
        document.getElementById('editTrId').value = transaction.id;
        document.getElementById('editTrType').value = transaction.type;
        document.getElementById('editTrDate').value = transaction.date;
        document.getElementById('editTrDesc').value = transaction.desc;
        document.getElementById('editTrAmount').value = transaction.amount;
        document.getElementById('editTrImage').value = '';
        
        editTransactionModal.show();
    }
    
    document.getElementById('saveEditTransactionBtn').addEventListener('click', async () => {
        const id = Number(document.getElementById('editTrId').value);
        const imageFile = document.getElementById('editTrImage').files[0];
        
        const data = getCurrentAccountData();
        const transaction = data.transactions.find(tr => tr.id === id);
        if (!transaction) return;

        let imageBase64 = transaction.image;
        if (imageFile) {
            try {
                if(imageFile.size > 2 * 1024 * 1024) {
                   Swal.fire('ไฟล์ใหญ่ไป', 'แนะนำให้ใช้รูปขนาดไม่เกิน 2MB', 'warning');
                   return;
                }
                imageBase64 = await fileToBase64(imageFile);
            } catch (error) {
                 Swal.fire('ผิดพลาด', 'ไม่สามารถแปลงรูปภาพได้', 'error');
                 return;
            }
        }

        transaction.type = document.getElementById('editTrType').value;
        transaction.date = document.getElementById('editTrDate').value;
        transaction.desc = document.getElementById('editTrDesc').value;
        transaction.amount = parseFloat(document.getElementById('editTrAmount').value);
        transaction.image = imageBase64;

        data.transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
        saveData();
        renderTransactions();
        renderDashboard();
        
        editTransactionModal.hide();
        Swal.fire('แก้ไขสำเร็จ!', '', 'success');
    });

    
    // --- Feature: Debt Management ---
    
    document.getElementById('debtManualPaymentCheck').addEventListener('change', (e) => {
        const manualGroup = document.getElementById('debtManualPaymentGroup');
        const interestInput = document.getElementById('debtInterest');
        const termInput = document.getElementById('debtTerm');

        if (e.target.checked) {
            manualGroup.style.display = 'block';
            document.getElementById('debtManualPayment').required = true;
            
            interestInput.value = 0;
            interestInput.disabled = true;
            
            termInput.disabled = false;
            termInput.required = true;
        } else {
            manualGroup.style.display = 'none';
            document.getElementById('debtManualPayment').required = false;

            interestInput.disabled = false;
            termInput.disabled = false;
            termInput.required = true;
        }
    });

    document.getElementById('debtForm').addEventListener('submit', (e) => {
        e.preventDefault();

        function saveNewDebt() {
            const newDebt = {
                id: Date.now(),
                name: document.getElementById('debtName').value,
                creditor: document.getElementById('debtCreditor').value.trim(),
                principal: principal, 
                interest: interest, 
                term: term,         
                paymentDate: parseInt(document.getElementById('debtPaymentDate').value),
                monthlyPayment: monthlyPayment, 
                paidInstallments: 0
            };
            
            if (isNaN(newDebt.principal) || isNaN(newDebt.paymentDate)) {
                 Swal.fire('ข้อมูลไม่ครบ', 'กรุณากรอกข้อมูลให้ครบถ้วน', 'error'); return;
            }
            if (isNaN(newDebt.monthlyPayment)) {
                console.error("Monthly Payment is NaN before saving:", newDebt);
                Swal.fire('ผิดพลาด', 'ไม่สามารถคำนวณยอดผ่อนได้', 'error');
                return;
            }

            getCurrentAccountData().debts.push(newDebt);
            saveData();
            renderDebts(); 
            renderDashboard(); 
            
            document.getElementById('debtForm').reset();
            document.getElementById('debtManualPaymentCheck').checked = false;
            document.getElementById('debtManualPaymentCheck').dispatchEvent(new Event('change'));

            Swal.fire('บันทึกหนี้สำเร็จ!', `ยอดผ่อน ฿${monthlyPayment.toFixed(2)} / เดือน (จำนวน ${term} งวด)`, 'success');
        }
        
        const principal = parseFloat(document.getElementById('debtPrincipal').value);
        const isManual = document.getElementById('debtManualPaymentCheck').checked;
        
        let interest = 0;
        let term = 0;
        let monthlyPayment = 0;

        term = parseInt(document.getElementById('debtTerm').value);
        if (isNaN(term) || term <= 0) {
             Swal.fire('ผิดพลาด', 'กรุณาระบุจำนวนเดือนให้ถูกต้อง', 'error'); return;
        }

        if (isManual) {
            interest = 0; 
            monthlyPayment = parseFloat(document.getElementById('debtManualPayment').value);
            
            if (isNaN(monthlyPayment) || monthlyPayment <= 0) {
                 Swal.fire('ผิดพลาด', 'กรุณาระบุยอดผ่อนต่อเดือน', 'error'); return;
            }
            
            if (monthlyPayment * term < principal) {
                 Swal.fire({
                    title: 'ยอดเงินไม่สัมพันธ์กัน',
                    text: `ยอดผ่อน (฿${monthlyPayment.toFixed(2)}) x จำนวนงวด (${term}) ได้น้อยกว่าเงินต้น (฿${principal.toFixed(2)}) คุณต้องการบันทึกต่อหรือไม่?`,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'บันทึกต่อ',
                    cancelButtonText: 'ยกเลิก'
                 }).then((result) => {
                    if (result.isConfirmed) {
                        saveNewDebt(); 
                    }
                 });
                 return; 
            }

        } else {
            interest = parseFloat(document.getElementById('debtInterest').value) || 0;
            monthlyPayment = calculatePMT(principal, interest, term);
        }

        saveNewDebt();
    });

    // (ปรับปรุง) แสดงผลหนี้ (กลับไปใช้เวอร์ชันที่มีปุ่ม Undo)
    function renderDebts() {
        const list = document.getElementById('debtList'); 
        const listPaidOff = document.getElementById('debtListPaidOff'); 
        const reminderList = document.getElementById('debtReminderList'); 
        
        const debtSummaryCountEl = document.getElementById('debtSummaryCount');
        const debtSummaryBalanceEl = document.getElementById('debtSummaryBalance');
        const debtSummaryMonthlyEl = document.getElementById('debtSummaryMonthly');

        const data = getCurrentAccountData();
        list.innerHTML = '';
        listPaidOff.innerHTML = '';
        if (reminderList) reminderList.innerHTML = '';

        let activeDebtCount = 0;
        let totalRemainingBalance = 0;
        let totalMonthlyPayment = 0;

        if (data.debts.length === 0) {
            const noDebtMsg = '<div class="list-group-item">ไม่มีรายการหนี้</div>';
            list.innerHTML = noDebtMsg;
            listPaidOff.innerHTML = noDebtMsg;
            if (reminderList) reminderList.innerHTML = noDebtMsg;
            debtSummaryCountEl.textContent = '0';
            debtSummaryBalanceEl.textContent = '฿0.00';
            debtSummaryMonthlyEl.textContent = '฿0.00';
            return;
        }
        
        let hasActiveDebt = false;
        let hasPaidOffDebt = false;
        let hasDueDebt = false; 

        data.debts.forEach(debt => {
            const remainingTerm = debt.term - debt.paidInstallments;
            const creditorHTML = debt.creditor ? 
                `<small class="text-muted d-block">เจ้าหนี้: ${debt.creditor}</small>` : '';

            const monthlyPayment = debt.monthlyPayment || 0; 
                
            const totalPaid = (debt.paidInstallments * monthlyPayment);
            const totalAmount = (debt.term * monthlyPayment); 
            const remainingBalance = Math.max(0, totalAmount - totalPaid); 

            if (remainingTerm <= 0) {
                hasPaidOffDebt = true;
                listPaidOff.insertAdjacentHTML('beforeend', `
                    <div class="list-group-item list-group-item-light">
                        <h5 class="mb-1 paid-off">
                            <i class="bi bi-check-circle-fill text-success"></i> ${debt.name}
                        </h5>
                        ${creditorHTML}
                        <small>ผ่อนครบ ${debt.term} งวดแล้ว</small>
                    </div>
                `);
            } else {
                hasActiveDebt = true;
                const { diffDays, statusClass, statusText } = getDaysUntilDue(debt.paymentDate);

                activeDebtCount++;
                totalRemainingBalance += remainingBalance;
                totalMonthlyPayment += monthlyPayment;

                // (กลับมา) สร้างปุ่ม Undo
                const undoButtonHTML = debt.paidInstallments > 0 ? 
                    `<button class="btn btn-sm btn-secondary btn-undo-debt-payment" data-id="${debt.id}" title="ยกเลิกการจ่ายงวดล่าสุด">
                        <i class="bi bi-arrow-counterclockwise"></i>
                    </button>` : 
                    `<button class="btn btn-sm btn-secondary" disabled title="ยังไม่ได้จ่าย">
                        <i class="bi bi-arrow-counterclockwise"></i>
                    </button>`;

                const itemHTML = `
                    <div class="list-group-item">
                        <div class="d-flex w-100 justify-content-between flex-wrap">
                            <h5 class="mb-1">${debt.name}</h5>
                            <span class="fw-bold ${statusClass}">
                                <i class="bi bi-calendar-event"></i> จ่ายวันที่ ${debt.paymentDate} ${statusText}
                            </span>
                        </div>
                        ${creditorHTML}
                        <div class="my-2">
                             <p class="mb-1">
                                <strong>ยอดผ่อน:</strong> ฿${monthlyPayment.toFixed(2)} / เดือน
                             </p>
                             <p class="mb-1">
                                <strong>คงเหลือ:</strong> ฿${remainingBalance.toFixed(2)} (${remainingTerm} งวด)
                             </p>
                             <p class="mb-1">
                                <strong>จ่ายแล้ว:</strong> ฿${totalPaid.toFixed(2)} / ฿${totalAmount.toFixed(2)} (${debt.paidInstallments}/${debt.term} งวด)
                             </p>
                        </div>
                        <div class="action-buttons mt-2 d-flex flex-wrap gap-2"> 
                            <button class="btn btn-sm btn-success btn-pay-debt" data-id="${debt.id}" title="จ่ายงวดนี้">
                                <i class="bi bi-check-circle-fill"></i> จ่ายงวดนี้
                            </button>
                            ${undoButtonHTML} <button class="btn btn-sm btn-warning btn-edit-debt" data-id="${debt.id}" title="แก้ไข">
                                <i class="bi bi-pencil-fill"></i>
                            </button>
                            <button class="btn btn-sm btn-danger btn-delete-debt" data-id="${debt.id}" title="ลบ">
                                <i class="bi bi-trash-fill"></i>
                            </button>
                        </div>
                    </div>
                `;
                
                list.insertAdjacentHTML('beforeend', itemHTML);
                
                // Reminder List (สำหรับ Dashboard หลัก)
                const today = new Date();
                const targetReminderDate = new Date(today.getFullYear(), today.getMonth(), debt.paymentDate);
                if (diffDays <= 31 && targetReminderDate.getMonth() === today.getMonth()) { 
                    hasDueDebt = true;
                    const reminderItemHTML = `
                        <div class="list-group-item list-group-item-action">
                            <div class="d-flex w-100 justify-content-between">
                                <h5 class="mb-1 ${statusClass}">${debt.name}</h5>
                                <span class="fw-bold ${statusClass}">${statusText}</span>
                            </div>
                            ${creditorHTML}
                            <p class="mb-1">ยอด: ฿${monthlyPayment.toFixed(2)} (คงเหลือ ${remainingTerm} งวด)</p>
                        </div>
                    `;
                    if(reminderList) reminderList.insertAdjacentHTML('beforeend', reminderItemHTML);
                }
            }
        });
        
        if (!hasActiveDebt) list.innerHTML = '<div class="list-group-item">ไม่มีรายการหนี้ที่ยังผ่อน</div>';
        if (!hasPaidOffDebt) listPaidOff.innerHTML = '<div class="list-group-item">ไม่มีรายการหนี้ที่ผ่อนหมดแล้ว</div>';
        if (reminderList && !hasDueDebt) reminderList.innerHTML = '<div class="list-group-item">ไม่มีหนี้ที่ใกล้ถึงกำหนดชำระในเดือนนี้</div>';

        debtSummaryCountEl.textContent = activeDebtCount;
        debtSummaryBalanceEl.textContent = `฿${totalRemainingBalance.toFixed(2)}`;
        debtSummaryMonthlyEl.textContent = `฿${totalMonthlyPayment.toFixed(2)}`;
    }
    
    // (ปรับปรุง) Event listener สำหรับปุ่มหนี้ (เพิ่ม Undo กลับมา)
    document.getElementById('debtList').addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button) return;
        
        const id = Number(button.dataset.id);

        if (button.classList.contains('btn-pay-debt')) {
            payDebtInstallment(id);
        } else if (button.classList.contains('btn-undo-debt-payment')) { // (กลับมา) เพิ่มเงื่อนไข Undo
             undoDebtPayment(id);
        } else if (button.classList.contains('btn-edit-debt')) {
            openEditDebtModal(id);
        } else if (button.classList.contains('btn-delete-debt')) {
            deleteDebt(id);
        }
    });
    
    function payDebtInstallment(id) {
         const data = getCurrentAccountData();
         const debt = data.debts.find(d => d.id === id);
         if (debt) {
            Swal.fire({
                title: 'ยืนยันการจ่าย',
                text: `จ่ายหนี้ "${debt.name}" 1 งวด (฿${(debt.monthlyPayment || 0).toFixed(2)}) ใช่หรือไม่?`,
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'ยืนยัน',
                cancelButtonText: 'ยกเลิก'
            }).then((result) => {
                if (result.isConfirmed) {
                    debt.paidInstallments += 1;
                    saveData();
                    renderDebts();
                    renderDashboard(); 
                    Swal.fire('บันทึกสำเร็จ!', `จ่ายงวดที่ ${debt.paidInstallments} แล้ว`, 'success');
                }
            });
        }
    }

    // (กลับมา) ฟังก์ชันยกเลิกการจ่าย
    function undoDebtPayment(id) {
         const data = getCurrentAccountData();
         const debt = data.debts.find(d => d.id === id);
         if (debt) {
             if (debt.paidInstallments <= 0) {
                 Swal.fire('ผิดพลาด', 'ไม่สามารถยกเลิกได้ จำนวนงวดที่จ่ายเป็น 0 แล้ว', 'error');
                 return;
             }
             
            Swal.fire({
                title: 'ยืนยันการยกเลิก',
                text: `ต้องการยกเลิกการจ่ายงวดล่าสุดของ "${debt.name}" ใช่หรือไม่?`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'ยืนยัน',
                cancelButtonText: 'ยกเลิก',
                confirmButtonColor: '#6c757d' // สีเทา
            }).then((result) => {
                if (result.isConfirmed) {
                    debt.paidInstallments -= 1;
                    saveData();
                    renderDebts();
                    renderDashboard(); 
                    Swal.fire('ยกเลิกสำเร็จ!', `จำนวนงวดที่จ่ายแล้วคือ ${debt.paidInstallments}`, 'success');
                }
            });
        }
    }


    function deleteDebt(id) {
         Swal.fire({
            title: 'ยืนยันการลบ',
            text: 'คุณต้องการลบรายการหนี้นี้ใช่หรือไม่?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'ลบ',
            cancelButtonText: 'ยกเลิก'
        }).then((result) => {
            if (result.isConfirmed) {
                const data = getCurrentAccountData();
                data.debts = data.debts.filter(d => d.id !== id);
                saveData();
                renderDebts();
                renderDashboard();
                Swal.fire('ลบแล้ว!', '', 'success');
            }
        });
    }

    function openEditDebtModal(id) {
        const data = getCurrentAccountData();
        const debt = data.debts.find(d => d.id === id);
        if (!debt) return;
        
        document.getElementById('editDebtId').value = debt.id;
        document.getElementById('editDebtName').value = debt.name;
        document.getElementById('editDebtCreditor').value = debt.creditor;
        document.getElementById('editDebtPrincipal').value = debt.principal;
        document.getElementById('editDebtPaymentDate').value = debt.paymentDate;
        document.getElementById('editDebtPaidInstallments').value = debt.paidInstallments;
        document.getElementById('editDebtTerm').value = debt.term;
        document.getElementById('editDebtInterest').value = debt.interest;
        document.getElementById('editDebtMonthlyPayment').value = debt.monthlyPayment;
        
        editDebtModal.show();
    }
    
    document.getElementById('saveEditDebtBtn').addEventListener('click', () => {
        const id = Number(document.getElementById('editDebtId').value);
        const data = getCurrentAccountData();
        const debt = data.debts.find(d => d.id === id);
        if (!debt) return;

        // อ่านค่าใหม่จาก Modal
        const newPaidInstallments = parseInt(document.getElementById('editDebtPaidInstallments').value);
        const term = parseInt(document.getElementById('editDebtTerm').value) || debt.term; // ใช้ term จาก modal หรือจากข้อมูลเดิม

         // (ใหม่) ตรวจสอบค่า paidInstallments ก่อนบันทึก
         if (isNaN(newPaidInstallments) || newPaidInstallments < 0) {
             Swal.fire('ผิดพลาด', 'จำนวนงวดที่จ่ายแล้วต้องไม่น้อยกว่า 0', 'error');
             return; // หยุดการทำงาน
         }
         if (newPaidInstallments > term) {
             Swal.fire('ผิดพลาด', `จำนวนงวดที่จ่ายแล้ว (${newPaidInstallments}) ต้องไม่เกินจำนวนงวดทั้งหมด (${term})`, 'error');
             return; // หยุดการทำงาน
         }


        debt.name = document.getElementById('editDebtName').value;
        debt.creditor = document.getElementById('editDebtCreditor').value;
        debt.principal = parseFloat(document.getElementById('editDebtPrincipal').value);
        debt.paymentDate = parseInt(document.getElementById('editDebtPaymentDate').value);
        debt.paidInstallments = newPaidInstallments; // ใช้ค่าที่ตรวจสอบแล้ว
        debt.term = term;
        debt.interest = parseFloat(document.getElementById('editDebtInterest').value);
        debt.monthlyPayment = parseFloat(document.getElementById('editDebtMonthlyPayment').value);


        saveData();
        renderDebts();
        renderDashboard();
        
        editDebtModal.hide();
        Swal.fire('แก้ไขหนี้สำเร็จ!', '', 'success');
    });


    // --- Feature: Dashboard --- (ไม่เปลี่ยนแปลง)
    document.getElementById('dashboardMonth').addEventListener('change', renderDashboard);

    function renderDashboard() {
        const data = getCurrentAccountData();
        
        let filterMonth = document.getElementById('dashboardMonth').value; 
        if (!filterMonth) {
            filterMonth = currentISOMonth; 
        }
        
        const filteredTransactions = data.transactions.filter(tr => tr.date.startsWith(filterMonth));

        let totalIncome = 0;
        let totalExpense = 0;
        const dailySummary = {};
        
        filteredTransactions.forEach(tr => {
            if (tr.type === 'income') {
                totalIncome += tr.amount;
            } else {
                totalExpense += tr.amount;
            }
            const date = tr.date;
            if (!dailySummary[date]) {
                dailySummary[date] = { income: 0, expense: 0 };
            }
            dailySummary[date][tr.type] += tr.amount;
        });
        
        const balance = totalIncome - totalExpense;

        document.getElementById('summaryIncome').textContent = `฿${totalIncome.toFixed(2)}`;
        document.getElementById('summaryExpense').textContent = `฿${totalExpense.toFixed(2)}`;
        document.getElementById('summaryBalance').textContent = `฿${balance.toFixed(2)}`;
        
        const ctx = document.getElementById('myChart').getContext('2d');
        const sortedDates = Object.keys(dailySummary).sort();
        const labels = sortedDates.map(date => date.split('-')[2]); 
        const incomeData = sortedDates.map(date => dailySummary[date].income);
        const expenseData = sortedDates.map(date => dailySummary[date].expense * -1); 

        if (myChartInstance) {
            myChartInstance.destroy(); 
        }
        
        myChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'รายรับ',
                        data: incomeData,
                        backgroundColor: 'rgba(75, 192, 192, 0.6)',
                        borderColor: 'rgba(75, 192, 192, 1)',
                    },
                    {
                        label: 'รายจ่าย',
                        data: expenseData,
                        backgroundColor: 'rgba(255, 99, 132, 0.6)',
                        borderColor: 'rgba(255, 99, 132, 1)',
                    }
                ]
            },
            options: { 
                scales: { 
                    x: { stacked: true },
                    y: { stacked: true, beginAtZero: true } 
                },
                plugins: {
                    title: {
                        display: true,
                        text: `สรุปรายวันสำหรับเดือน ${filterMonth}`
                    }
                }
            }
        });
        
        // อัปเดต Debt Reminder ใน Dashboard หลัก เมื่อ Dashboard ถูก render
        if(!document.getElementById('page-dashboard').classList.contains('d-none')) {
             renderDebts();
        }
    }

    // --- Feature: Excel Import/Export --- (ไม่เปลี่ยนแปลง)
    document.getElementById('exportExcelBtn').addEventListener('click', () => {
        const data = getCurrentAccountData();
        if (data.transactions.length === 0 && data.debts.length === 0) {
            Swal.fire('ไม่มีข้อมูล', 'ไม่มีข้อมูลให้ส่งออก', 'info');
            return;
        }

        const wb = XLSX.utils.book_new();
        
        const transactionsToExport = data.transactions.map(tr => ({
            id: tr.id,
            type: tr.type,
            date: tr.date,
            desc: tr.desc,
            amount: tr.amount,
            image_base64: tr.image 
        }));
        const ws_trans = XLSX.utils.json_to_sheet(transactionsToExport);
        XLSX.utils.book_append_sheet(wb, ws_trans, "Transactions");
        
        const ws_debts = XLSX.utils.json_to_sheet(data.debts);
        XLSX.utils.book_append_sheet(wb, ws_debts, "Debts");

        const filename = `backup_${AppData.currentAccount}_${new Date().toISOString().split('T')[0]}.xlsx`;
        XLSX.writeFile(wb, filename);
        Swal.fire('ส่งออกสำเร็จ!', `บันทึกไฟล์ ${filename} แล้ว (รูปภาพถูกบันทึกเป็นข้อความ Base64)`, 'success');
    });

    document.getElementById('importExcelInput').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const data = event.target.result;
            const wb = XLSX.read(data, { type: 'binary' });

            Swal.fire({
                title: 'ยืนยันการนำเข้า',
                text: "ข้อมูลปัจจุบันในบัญชีนี้จะถูกแทนที่! ต้องการดำเนินการต่อหรือไม่?",
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'ยืนยัน',
                cancelButtonText: 'ยกเลิก'
            }).then((result) => {
                if (result.isConfirmed) {
                    try {
                        const currentData = getCurrentAccountData();
                        
                        const ws_trans = wb.Sheets["Transactions"];
                        if (ws_trans) {
                            const importedTransactions = XLSX.utils.sheet_to_json(ws_trans);
                            currentData.transactions = importedTransactions.map(tr => ({
                                ...tr, 
                                image: tr.image_base64 || tr.image || null
                            }));
                        }
                        
                        const ws_debts = wb.Sheets["Debts"];
                        if (ws_debts) {
                            currentData.debts = XLSX.utils.sheet_to_json(ws_debts);
                        }

                        saveData();
                        renderAll();
                        Swal.fire('นำเข้าสำเร็จ!', 'ข้อมูลถูกเขียนทับแล้ว', 'success');
                    } catch (err) {
                        Swal.fire('ผิดพลาด', 'ไฟล์ Excel ไม่ถูกต้อง', 'error');
                        console.error(err);
                    }
                }
            });
        };
        reader.readAsBinaryString(file);
        e.target.value = null; 
    });

    // --- Feature: PWA Service Worker --- (ไม่เปลี่ยนแปลง)
    function registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('service-worker.js')
                .then(registration => console.log('Service Worker registered:', registration))
                .catch(error => console.error('Service Worker registration failed:', error));
        }
    }

    // --- Initial Load --- (ไม่เปลี่ยนแปลง)
    
    editTransactionModal = new bootstrap.Modal(document.getElementById('editTransactionModal'));
    editDebtModal = new bootstrap.Modal(document.getElementById('editDebtModal'));

    document.getElementById('dashboardMonth').value = currentISOMonth;
    document.getElementById('trFilterDate').value = currentISODate;
    document.getElementById('trFilterStart').value = currentISODate;
    document.getElementById('trFilterEnd').value = currentISODate;
    document.getElementById('trDate').value = currentISODate; // ตั้งค่าวันที่ในฟอร์มบันทึกเป็น "วันนี้"

    loadData();
    renderAll();
    showPage('dashboard'); // แสดงหน้า Dashboard เป็นหน้าแรก
    registerServiceWorker();

});