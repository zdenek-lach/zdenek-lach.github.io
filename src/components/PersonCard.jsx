export default function PersonCard({ name, role, img }) {
  return (
    <div className="flex flex-col items-center text-center p-4 rounded-2xl shadow-md bg-white h-full">
      <img
        src={img}
        alt={name}
        className="w-full aspect-square object-cover rounded-xl shadow-sm"
      />
      <h3 className="mt-4 text-lg font-semibold text-gray-800">{name}</h3>
      <p className="text-sm text-gray-500">{role}</p>
    </div>
  )
}
