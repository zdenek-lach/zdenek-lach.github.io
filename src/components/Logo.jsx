const Logo = () => {
  return (
    <div className="flex items-center gap-3">
      <div className="w-24 h-24 rounded-full bg-gradient-to-br from-skyblue to-peach flex items-center justify-center shadow-md">
        <img src="/icons/rings.svg" alt="Logo" className="w-15 h-15 object-contain" />
      </div>
      <div className="font-semibold text-slate-800 text-4xl ">A + Z</div>
    </div>
  )
}

export default Logo
