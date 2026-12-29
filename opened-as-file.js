// ดับเบิลคลิกไฟล์ html ตรง ๆ จะไม่มีเซิร์ฟเวอร์ให้คุยด้วย หน้าจะว่างเปล่า จึงบอกวิธีเปิดที่ถูกแทน
if (!location.protocol.startsWith('http')) {
  document.body.className = 'panel';
  document.body.innerHTML = '<div class="book"><h1>เปิดด้วยไฟล์ start.bat</h1><p>หน้านี้เป็นส่วนหนึ่งของระบบจองคิว เปิดจากไฟล์โดยตรงไม่ได้ ให้ดับเบิลคลิก start.bat ในโฟลเดอร์ queue-booking แล้วหน้าหลังบ้านจะเปิดขึ้นมาเอง</p></div>';
}
