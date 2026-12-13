"""
Gokula Fresh Dairy – 3-Slide Pitch Deck Generator
Run:  python make_pptx.py
Output: Gokula_Fresh_Dairy_Pitch.pptx
"""
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt
import pptx.oxml.ns as nsmap
from lxml import etree

# ── colour palette ──────────────────────────────────────────
DARK_NAVY   = RGBColor(0x0D, 0x1B, 0x2A)
MID_NAVY    = RGBColor(0x1A, 0x2E, 0x44)
FOREST_GREEN= RGBColor(0x14, 0x53, 0x2D)
BRIGHT_GREEN= RGBColor(0x4A, 0xDE, 0x80)
ACCENT_GREEN= RGBColor(0x16, 0xA3, 0x4A)
WHITE       = RGBColor(0xFF, 0xFF, 0xFF)
WHITE70     = RGBColor(0xB0, 0xBE, 0xCC)
AMBER       = RGBColor(0xF5, 0x9E, 0x0B)
RED_LIGHT   = RGBColor(0xFC, 0xA5, 0xA5)
BLUE_LIGHT  = RGBColor(0x38, 0xBD, 0xF8)
PURPLE_LIGHT= RGBColor(0xC0, 0x84, 0xFC)

W, H = Inches(13.33), Inches(7.5)   # 16:9

prs = Presentation()
prs.slide_width  = W
prs.slide_height = H

blank_layout = prs.slide_layouts[6]  # completely blank

def add_rect(slide, l, t, w, h, fill_rgb, alpha=None):
    shape = slide.shapes.add_shape(1, l, t, w, h)
    shape.line.fill.background()
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_rgb
    return shape

def add_text_box(slide, text, l, t, w, h,
                 size=14, bold=False, color=WHITE, align=PP_ALIGN.LEFT,
                 italic=False, wrap=True):
    txb = slide.shapes.add_textbox(l, t, w, h)
    tf  = txb.text_frame
    tf.word_wrap = wrap
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = color
    return txb

def add_stat_card(slide, l, t, w, h, icon, value, label, bar_color=ACCENT_GREEN):
    # card bg
    card = add_rect(slide, l, t, w, h, RGBColor(0x1E,0x2D,0x3D))
    # top bar
    bar = add_rect(slide, l, t, w, Inches(0.07), bar_color)
    # icon
    add_text_box(slide, icon, l+Inches(0.18), t+Inches(0.12), w-Inches(0.3), Inches(0.4), size=20, align=PP_ALIGN.LEFT)
    # value
    add_text_box(slide, value, l+Inches(0.18), t+Inches(0.5), w-Inches(0.3), Inches(0.55), size=28, bold=True, color=WHITE, align=PP_ALIGN.LEFT)
    # label
    add_text_box(slide, label, l+Inches(0.18), t+Inches(1.0), w-Inches(0.3), Inches(0.4), size=9, color=WHITE70, align=PP_ALIGN.LEFT)

def add_problem_card(slide, l, t, w, h, icon, title, body):
    add_rect(slide, l, t, w, h, RGBColor(0x2D,0x14,0x14))
    add_text_box(slide, icon, l+Inches(0.15), t+Inches(0.1), Inches(0.4), Inches(0.4), size=18)
    add_text_box(slide, title, l+Inches(0.6), t+Inches(0.08), w-Inches(0.75), Inches(0.3), size=11, bold=True, color=RED_LIGHT)
    add_text_box(slide, body,  l+Inches(0.6), t+Inches(0.36), w-Inches(0.75), Inches(0.55), size=9.5, color=WHITE70)

def add_dash_card(slide, l, t, w, h, icon, title, items, title_color, bg_rgb):
    add_rect(slide, l, t, w, h, bg_rgb)
    add_text_box(slide, f"{icon}  {title}", l+Inches(0.18), t+Inches(0.12), w-Inches(0.3), Inches(0.3), size=12, bold=True, color=title_color)
    bullet_text = "\n".join(f"✓  {item}" for item in items)
    add_text_box(slide, bullet_text, l+Inches(0.18), t+Inches(0.46), w-Inches(0.3), h-Inches(0.56), size=9.5, color=WHITE70)

# ════════════════════════════════════════════════════════
# SLIDE 1 — THE CLIENT PROBLEM
# ════════════════════════════════════════════════════════
s1 = prs.slides.add_slide(blank_layout)

# Background
add_rect(s1, 0, 0, W, H, DARK_NAVY)
add_rect(s1, 0, 0, W, Inches(0.07), ACCENT_GREEN)   # top accent bar

# Badge
add_text_box(s1, "🌱  Digital Innovators · Summer AI Internship 2027 · Slide 1 of 3",
             Inches(0.5), Inches(0.15), Inches(9), Inches(0.3), size=9, color=WHITE70)

# Eyebrow
add_text_box(s1, "THE CLIENT PROBLEM", Inches(0.5), Inches(0.52),
             Inches(8), Inches(0.28), size=10, bold=True, color=BRIGHT_GREEN)

# Title
add_text_box(s1, "Gokula Fresh Dairy – From Manual Tracking to Smart Dairy Management",
             Inches(0.5), Inches(0.78), Inches(12.3), Inches(0.65), size=26, bold=True, color=WHITE)

# Subtitle
add_text_box(s1, "Family dairy · Vijayanagar, Mysuru · 180 households · Morning milk deliveries · ₹56 per litre",
             Inches(0.5), Inches(1.42), Inches(12), Inches(0.3), size=11, color=WHITE70)

# Stat cards  (y=1.82, height=1.35)
CW = Inches(2.9)
CH = Inches(1.42)
CY = Inches(1.82)
GAP = Inches(0.22)
add_stat_card(s1, Inches(0.5),              CY, CW, CH, "🏘️", "180",  "Households Served Daily",    ACCENT_GREEN)
add_stat_card(s1, Inches(0.5)+CW+GAP,      CY, CW, CH, "📅", "2",    "Days on Monthly Billing",    AMBER)
add_stat_card(s1, Inches(0.5)+2*(CW+GAP),  CY, CW, CH, "⚠️", "12",   "Monthly Bill Disputes",      RGBColor(0xDC,0x26,0x26))
add_stat_card(s1, Inches(0.5)+3*(CW+GAP),  CY, CW, CH, "💰", "₹56",  "Per Litre Milk Price",       BLUE_LIGHT)

# Problem cards (2×2 grid)
PW = Inches(5.9); PH = Inches(1.1); PY1 = Inches(3.42); PY2 = Inches(4.6)
add_problem_card(s1, Inches(0.5),    PY1, PW, PH, "📓", "Paper Notebook Delivery Tracking",
                 "Delivery staff record each household in handwritten notebooks every morning — error-prone and hard to audit.")
add_problem_card(s1, Inches(6.9),    PY1, PW, PH, "📱", "Pause Requests via Phone & WhatsApp",
                 "Customers call or message the owner to pause deliveries. Requests are frequently missed or forgotten.")
add_problem_card(s1, Inches(0.5),    PY2, PW, PH, "🧾", "2 Full Days of Manual Billing Each Month",
                 "Owner manually totals each household's deliveries from notebooks to calculate the monthly bill.")
add_problem_card(s1, Inches(6.9),    PY2, PW, PH, "🚨", "12 Bill Disputes Every Month",
                 "Paused days are sometimes charged in error. Approximately 12 customers dispute their bills each month.")

# Footer
add_rect(s1, 0, Inches(7.1), W, Inches(0.4), RGBColor(0x0A,0x14,0x1E))
add_text_box(s1, "🐄  GOKULA FRESH DAIRY", Inches(0.5), Inches(7.15), Inches(4), Inches(0.3), size=10, bold=True, color=BRIGHT_GREEN)
add_text_box(s1, "Smart Deliveries · Accurate Billing · Better Customer Experience",
             Inches(4.5), Inches(7.15), Inches(5), Inches(0.3), size=9, color=WHITE70, align=PP_ALIGN.CENTER)
add_text_box(s1, "01 / 03", Inches(12.3), Inches(7.15), Inches(0.9), Inches(0.3), size=9, color=WHITE70, align=PP_ALIGN.RIGHT)


# ════════════════════════════════════════════════════════
# SLIDE 2 — OUR SOLUTION
# ════════════════════════════════════════════════════════
s2 = prs.slides.add_slide(blank_layout)

add_rect(s2, 0, 0, W, H, FOREST_GREEN)
add_rect(s2, 0, 0, W, Inches(0.07), BRIGHT_GREEN)

add_text_box(s2, "🌱  Digital Innovators · Summer AI Internship 2027 · Slide 2 of 3",
             Inches(0.5), Inches(0.15), Inches(9), Inches(0.3), size=9, color=WHITE70)
add_text_box(s2, "OUR SOLUTION", Inches(0.5), Inches(0.52), Inches(8), Inches(0.28), size=10, bold=True, color=BRIGHT_GREEN)
add_text_box(s2, "Introducing Gokula Fresh Dairy – Smart Digital Management System",
             Inches(0.5), Inches(0.78), Inches(12.3), Inches(0.6), size=24, bold=True, color=WHITE)
add_text_box(s2, "One centralized web application · Three role-based dashboards · Real-time data · Secure access",
             Inches(0.5), Inches(1.38), Inches(12), Inches(0.28), size=11, color=WHITE70)

# Dashboard cards
DCW = Inches(3.98); DCH = Inches(2.1); DCY = Inches(1.78
)
add_dash_card(s2, Inches(0.5),            DCY, DCW, DCH, "👤", "Customer Dashboard",
              ["Secure login and registration","View daily milk quantity & price","Pause & resume milk deliveries",
               "Complete delivery history","Running monthly bill (live)","Previous bills & payment status"],
              BRIGHT_GREEN, RGBColor(0x05,0x2E,0x16))

add_dash_card(s2, Inches(0.5)+DCW+Inches(0.22), DCY, DCW, DCH, "🚚", "Delivery Staff Dashboard",
              ["Individual login per staff member","View only assigned customers","Customer address & milk quantity",
               "Mark: Completed / Not Delivered","View pending & completed deliveries","Daily delivery history by date"],
              BLUE_LIGHT, RGBColor(0x07,0x2A,0x40))

add_dash_card(s2, Inches(0.5)+2*(DCW+Inches(0.22)), DCY, DCW, DCH, "🛡️", "Admin Dashboard",
              ["One authorized administrator","Manage customers & delivery staff","Assign customers to staff routes",
               "Manage subscriptions & pricing","Track all daily deliveries","Bills, payments & revenue reports"],
              PURPLE_LIGHT, RGBColor(0x1E,0x0F,0x40))

# Architecture label
add_text_box(s2, "System Architecture",
             Inches(0.5), Inches(4.08), Inches(4), Inches(0.28), size=10, bold=True, color=WHITE70)

# Arch boxes
arch_y = Inches(4.42)
add_rect(s2, Inches(0.5), arch_y, Inches(1.5), Inches(0.95), RGBColor(0x05,0x2E,0x16))
add_text_box(s2, "👤 Customer\n🚚 Delivery Staff\n🛡️ Admin",
             Inches(0.6), arch_y+Inches(0.05), Inches(1.3), Inches(0.85), size=9, color=BRIGHT_GREEN)

add_text_box(s2, "──▶", Inches(2.1), arch_y+Inches(0.3), Inches(0.6), Inches(0.3), size=14, color=WHITE70)

add_rect(s2, Inches(2.75), arch_y, Inches(3.0), Inches(0.95), RGBColor(0x0A,0x33,0x1A))
add_text_box(s2, "🐄  Web Application\nReact · Vite · Tailwind CSS",
             Inches(2.9), arch_y+Inches(0.1), Inches(2.7), Inches(0.75), size=10, bold=True, color=BRIGHT_GREEN)

add_text_box(s2, "──▶", Inches(5.85), arch_y+Inches(0.3), Inches(0.6), Inches(0.3), size=14, color=WHITE70)

add_rect(s2, Inches(6.5), arch_y, Inches(3.4), Inches(0.95), RGBColor(0x2D,0x1A,0x05))
add_text_box(s2, "🗄️  Supabase PostgreSQL\nAuth · RLS · 9 Tables",
             Inches(6.65), arch_y+Inches(0.1), Inches(3.1), Inches(0.75), size=10, bold=True, color=AMBER)

# Tech stack
tech_y = Inches(5.6)
add_text_box(s2, "Technology Stack:", Inches(0.5), tech_y, Inches(2), Inches(0.25), size=10, bold=True, color=WHITE70)
techs = ["⚛️ React","⚡ Vite","🎨 Tailwind CSS","🗄️ Supabase","🐘 PostgreSQL","🔐 Auth","🛡️ RLS","🐙 GitHub","▲ Vercel"]
tx = Inches(2.3)
for tech in techs:
    add_rect(s2, tx, tech_y-Inches(0.03), Inches(1.1), Inches(0.32), RGBColor(0x1A,0x3A,0x2A))
    add_text_box(s2, tech, tx+Inches(0.08), tech_y, Inches(0.95), Inches(0.26), size=8.5, color=WHITE70)
    tx += Inches(1.18)

# Footer
add_rect(s2, 0, Inches(7.1), W, Inches(0.4), RGBColor(0x03,0x1A,0x0C))
add_text_box(s2, "🐄  GOKULA FRESH DAIRY", Inches(0.5), Inches(7.15), Inches(4), Inches(0.3), size=10, bold=True, color=BRIGHT_GREEN)
add_text_box(s2, "Smart Deliveries · Accurate Billing · Better Customer Experience",
             Inches(4.5), Inches(7.15), Inches(5), Inches(0.3), size=9, color=WHITE70, align=PP_ALIGN.CENTER)
add_text_box(s2, "02 / 03", Inches(12.3), Inches(7.15), Inches(0.9), Inches(0.3), size=9, color=WHITE70, align=PP_ALIGN.RIGHT)


# ════════════════════════════════════════════════════════
# SLIDE 3 — BUSINESS VALUE
# ════════════════════════════════════════════════════════
s3 = prs.slides.add_slide(blank_layout)

add_rect(s3, 0, 0, W, H, RGBColor(0x0F,0x17,0x2A))
add_rect(s3, 0, 0, W, Inches(0.07), AMBER)

add_text_box(s3, "🌱  Digital Innovators · Summer AI Internship 2027 · Slide 3 of 3",
             Inches(0.5), Inches(0.15), Inches(9), Inches(0.3), size=9, color=WHITE70)
add_text_box(s3, "BUSINESS VALUE – BEFORE VS AFTER", Inches(0.5), Inches(0.52),
             Inches(10), Inches(0.28), size=10, bold=True, color=AMBER)
add_text_box(s3, "Measurable Business Value & Expected Impact",
             Inches(0.5), Inches(0.78), Inches(12.3), Inches(0.55), size=24, bold=True, color=WHITE)
add_text_box(s3, "Baseline metrics from client · After-results labelled TARGET / EXPECTED IMPACT — not yet measured",
             Inches(0.5), Inches(1.32), Inches(12), Inches(0.28), size=10, color=WHITE70)

# Table header
TY = Inches(1.72); TLW = Inches(7.8)
add_rect(s3, Inches(0.5), TY, TLW, Inches(0.32), RGBColor(0x1A,0x26,0x3A))
add_text_box(s3, "Metric", Inches(0.6), TY+Inches(0.04), Inches(2.2), Inches(0.24), size=9, bold=True, color=WHITE70)
add_text_box(s3, "Before (Baseline)", Inches(2.9), TY+Inches(0.04), Inches(2.2), Inches(0.24), size=9, bold=True, color=WHITE70)
add_text_box(s3, "After — Expected Impact", Inches(5.3), TY+Inches(0.04), Inches(2.8), Inches(0.24), size=9, bold=True, color=WHITE70)

rows = [
    ("📋 Delivery Tracking",    "Paper notebooks",          "Digital · real-time  [TARGET]"),
    ("📱 Pause Requests",       "Phone calls & WhatsApp",   "In-app self-service  [TARGET]"),
    ("📅 Monthly Billing Work", "2 full days manual",       "Auto-calculated  [TARGET]"),
    ("⚠️ Bill Disputes / Month","12 disputes",              "Near zero  [TARGET]"),
    ("👁️ Delivery Visibility",  "No real-time view",        "Live per-household  [TARGET]"),
    ("🏘️ Households Served",    "180 (manual process)",     "180+ scalable  [TARGET]"),
]
row_h = Inches(0.52)
for i, (metric, before, after) in enumerate(rows):
    ry = TY + Inches(0.32) + i * row_h
    bg = RGBColor(0x14,0x1E,0x2E) if i % 2 == 0 else RGBColor(0x10,0x18,0x26)
    add_rect(s3, Inches(0.5), ry, TLW, row_h, bg)
    add_text_box(s3, metric, Inches(0.6), ry+Inches(0.1), Inches(2.2), Inches(0.32), size=10, color=WHITE)
    add_text_box(s3, before, Inches(2.9), ry+Inches(0.1), Inches(2.2), Inches(0.32), size=10, color=RED_LIGHT)
    add_text_box(s3, after,  Inches(5.3), ry+Inches(0.1), Inches(2.8), Inches(0.32), size=10, color=BRIGHT_GREEN)

# Impact statement
IS_Y = Inches(5.0)
add_rect(s3, Inches(0.5), IS_Y, TLW, Inches(0.72), RGBColor(0x0C,0x24,0x14))
add_text_box(s3,
    '"Our solution aims to reduce manual billing effort, prevent missed pause requests,\n'
    'improve delivery accountability and reduce billing disputes."',
    Inches(0.65), IS_Y+Inches(0.08), TLW-Inches(0.3), Inches(0.56),
    size=10, italic=True, color=WHITE70)

# Right column — billing example
RX = Inches(8.6); RY = Inches(1.72); RW = Inches(4.2)

add_rect(s3, RX, RY, RW, Inches(1.9), RGBColor(0x05,0x2E,0x16))
add_text_box(s3, "✅  Billing Calculation Example",
             RX+Inches(0.18), RY+Inches(0.1), RW-Inches(0.3), Inches(0.28),
             size=9, bold=True, color=WHITE70)
add_text_box(s3, "Sharma · 1 litre/day · 25 deliveries",
             RX+Inches(0.18), RY+Inches(0.4), RW-Inches(0.3), Inches(0.28),
             size=10, color=WHITE)
add_text_box(s3, "25 × 1 × ₹56  =  ₹1,400",
             RX+Inches(0.18), RY+Inches(0.7), RW-Inches(0.3), Inches(0.42),
             size=18, bold=True, color=BRIGHT_GREEN, align=PP_ALIGN.CENTER)
add_text_box(s3, "Paused days & Not Delivered = excluded from billing",
             RX+Inches(0.18), RY+Inches(1.14), RW-Inches(0.3), Inches(0.28),
             size=9, color=WHITE70, align=PP_ALIGN.CENTER)

# Key features delivered
add_rect(s3, RX, RY+Inches(2.0), RW, Inches(2.2), RGBColor(0x14,0x1E,0x2E))
add_text_box(s3, "Key Features Delivered",
             RX+Inches(0.18), RY+Inches(2.1), RW-Inches(0.3), Inches(0.28), size=9, bold=True, color=WHITE70)
feats = ["Role-based access control (RLS)","Digital pause & resume system",
         "Automated bill calculation engine","Per-household delivery tracking",
         "Multi-staff route management","Revenue & payment reports"]
for fi, feat in enumerate(feats):
    fy = RY + Inches(2.42) + fi * Inches(0.3)
    add_text_box(s3, f"✓  {feat}", RX+Inches(0.18), fy, RW-Inches(0.3), Inches(0.28), size=9.5, color=WHITE70)

# Closing tagline
add_rect(s3, RX, RY+Inches(4.3), RW, Inches(0.75), RGBColor(0x05,0x2E,0x16))
add_text_box(s3, "🐄  Gokula Fresh Dairy",
             RX+Inches(0.18), RY+Inches(4.35), RW-Inches(0.3), Inches(0.3),
             size=13, bold=True, color=BRIGHT_GREEN, align=PP_ALIGN.CENTER)
add_text_box(s3, "Smart Deliveries. Accurate Billing. Better Customer Experience.",
             RX+Inches(0.18), RY+Inches(4.65), RW-Inches(0.3), Inches(0.28),
             size=9, color=WHITE70, align=PP_ALIGN.CENTER)

# Footer
add_rect(s3, 0, Inches(7.1), W, Inches(0.4), RGBColor(0x07,0x0F,0x1A))
add_text_box(s3, "🐄  GOKULA FRESH DAIRY", Inches(0.5), Inches(7.15), Inches(4), Inches(0.3), size=10, bold=True, color=BRIGHT_GREEN)
add_text_box(s3, "Digital Innovators · Summer AI Internship 2027",
             Inches(4.5), Inches(7.15), Inches(5), Inches(0.3), size=9, color=WHITE70, align=PP_ALIGN.CENTER)
add_text_box(s3, "03 / 03", Inches(12.3), Inches(7.15), Inches(0.9), Inches(0.3), size=9, color=WHITE70, align=PP_ALIGN.RIGHT)


# ── Save ────────────────────────────────────────────────
out = "Gokula_Fresh_Dairy_Pitch.pptx"
prs.save(out)
print(f"✅  Saved: {out}")
print(f"   Slides: {len(prs.slides)}")
