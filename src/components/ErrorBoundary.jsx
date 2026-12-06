import { Component } from 'react'

// لو أي شاشة وقعت بسبب خطأ، بدل الصفحة البيضا بتظهر رسالة وزرار إعادة تحميل
export default class ErrorBoundary extends Component {
  constructor(p) { super(p); this.state = { err: null } }
  static getDerivedStateFromError(err) { return { err } }
  componentDidCatch(err, info) { console.error('App crashed:', err, info) }
  render() {
    if (!this.state.err) return this.props.children
    return (
      <div className="center-screen">
        <div className="card narrow center-text">
          <div className="empty-ic">!</div>
          <h2>حصلت مشكلة غير متوقعة</h2>
          <p className="muted mt">بياناتك محفوظة. اضغط إعادة تحميل وكمّل.</p>
          <div className="row-actions" style={{ justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={() => window.location.reload()}>إعادة تحميل</button>
            <button className="btn btn-ghost" onClick={() => { window.location.hash = '/'; window.location.reload() }}>الرئيسية</button>
          </div>
          <details className="muted small mt" style={{ textAlign: 'left' }} dir="ltr">
            <summary>تفاصيل</summary>{String(this.state.err?.message || this.state.err)}
          </details>
        </div>
      </div>
    )
  }
}
